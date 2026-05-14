/**
 * Frontend/lib/monitoring/detection.ts
 *
 * Multi-signal detection engine for exam proctoring.
 * - BlazeFace  → face count, face size ratio, head-turn heuristic
 * - COCO-SSD lite → full-body "person" count (background figures)
 *
 * Both models are dynamically imported (no bundle impact on page load).
 * BlazeFace loads first; COCO-SSD loads in parallel and degrades gracefully.
 */

/* ─── Types ─────────────────────────────────────────────────────── */

export type ModelStatus = "loading" | "ready" | "error" | "unavailable";

export type FaceDetail = {
  probability: number;
  topLeft: [number, number];
  bottomRight: [number, number];
  /** [rightEye, leftEye, noseTip, mouthCenter, rightEar, leftEar] */
  landmarks: Array<[number, number]>;
  /** face area / frame area — proxy for distance from camera */
  relativeSizeRatio: number;
  /**
   * Simple head-turn score: |nose_x − eye_midpoint_x| / eye_distance.
   * 0 = looking straight ahead; > 0.35 = significantly turned.
   */
  headTurnScore: number;
};

export type PersonDetail = {
  score: number;
  /** [x, y, width, height] in pixels */
  bbox: [number, number, number, number];
};

export type DetectionResult = {
  faceCount: number;
  personCount: number;
  faceDetails: FaceDetail[];
  personDetails: PersonDetail[];
  /** 2+ faces in frame */
  multipleFaces: boolean;
  /** persons > faces AND at least 1 face visible (someone in background) */
  backgroundPersonDetected: boolean;
  /** 0 faces, 1+ person bodies visible (student turned away) */
  awayFromCamera: boolean;
  /** 0 faces AND 0 persons */
  nobodyDetected: boolean;
  confidence: {
    faces: number;
    persons: number;
    headTurn: number;
  };
  modelStatus: {
    blazeface: ModelStatus;
    cocoSsd: ModelStatus;
  };
};

/* ─── Internal model interfaces (avoid importing heavy packages at TS compile time) ── */

interface BlazeFaceModel {
  estimateFaces(
    input: HTMLVideoElement,
    returnTensors: boolean
  ): Promise<
    Array<{
      topLeft: number[] | Float32Array;
      bottomRight: number[] | Float32Array;
      landmarks: number[][] | Float32Array[];
      probability: number | number[] | Float32Array;
    }>
  >;
}

interface CocoSsdPrediction {
  class: string;
  score: number;
  bbox: [number, number, number, number];
}

interface CocoSsdModel {
  detect(input: HTMLVideoElement): Promise<CocoSsdPrediction[]>;
}

/* ─── Engine ─────────────────────────────────────────────────────── */

class DetectionEngine {
  private blazefaceModel: BlazeFaceModel | null = null;
  private cocoModel: CocoSsdModel | null = null;

  private _blazefaceStatus: ModelStatus = "loading";
  private _cocoStatus: ModelStatus = "loading";

  private initPromise: Promise<void> | null = null;

  /** Call once to begin loading models in the background. Safe to call multiple times. */
  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._doInit();
    return this.initPromise;
  }

  private async _doInit(): Promise<void> {
    // TF.js runtime must load first
    try {
      await import("@tensorflow/tfjs");
    } catch (e) {
      console.error("[DetectionEngine] Failed to load TF.js runtime:", e);
      this._blazefaceStatus = "error";
      this._cocoStatus = "error";
      return;
    }

    // Load both models in parallel — each failure is independent
    const [bfResult, cocoResult] = await Promise.allSettled([
      this._loadBlazeFace(),
      this._loadCocoSsd(),
    ]);

    if (bfResult.status === "fulfilled") {
      this.blazefaceModel = bfResult.value;
      this._blazefaceStatus = "ready";
    } else {
      this._blazefaceStatus = "error";
      console.error("[DetectionEngine] BlazeFace failed:", bfResult.reason);
    }

    if (cocoResult.status === "fulfilled") {
      this.cocoModel = cocoResult.value;
      this._cocoStatus = "ready";
    } else {
      this._cocoStatus = "error";
      console.warn(
        "[DetectionEngine] COCO-SSD unavailable (background detection disabled):",
        cocoResult.reason
      );
    }
  }

  private async _loadBlazeFace(): Promise<BlazeFaceModel> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bf = await import("@tensorflow-models/blazeface" as any);
    return bf.load();
  }

  private async _loadCocoSsd(): Promise<CocoSsdModel> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const coco = await import("@tensorflow-models/coco-ssd" as any);
    return coco.load({ base: "lite_mobilenet_v2" });
  }

  /** Run a detection pass on the current video frame. Returns null if not ready. */
  async detect(video: HTMLVideoElement): Promise<DetectionResult | null> {
    if (this._blazefaceStatus !== "ready" || !this.blazefaceModel) return null;
    if (video.readyState < 2 || video.videoWidth === 0) return null;

    const frameArea = video.videoWidth * video.videoHeight;

    /* ── BlazeFace pass ──────────────────────────────────────── */
    let faceDetails: FaceDetail[] = [];
    try {
      const raw = await this.blazefaceModel.estimateFaces(video, false);
      faceDetails = raw
        .map((p) => {
          const tl = Array.from(p.topLeft) as [number, number];
          const br = Array.from(p.bottomRight) as [number, number];
          const w = br[0] - tl[0];
          const h = br[1] - tl[1];

          const landmarks = (p.landmarks as number[][] | Float32Array[]).map(
            (l) => Array.from(l) as [number, number]
          );

          const prob =
            typeof p.probability === "number"
              ? p.probability
              : Array.from(p.probability as Float32Array | number[])[0];

          // Head-turn heuristic from eye / nose landmarks
          let headTurnScore = 0;
          if (landmarks.length >= 3) {
            const [rx, ry] = landmarks[0]; // rightEye
            const [lx, ly] = landmarks[1]; // leftEye
            const [nx, ny] = landmarks[2]; // noseTip
            void ry; void ly; void ny; // suppress unused warnings
            const eyeMidX = (rx + lx) / 2;
            const eyeDist = Math.abs(rx - lx);
            if (eyeDist > 0) {
              headTurnScore = Math.abs(nx - eyeMidX) / eyeDist;
            }
          }

          return {
            probability: prob,
            topLeft: tl,
            bottomRight: br,
            landmarks,
            relativeSizeRatio: frameArea > 0 ? (w * h) / frameArea : 0,
            headTurnScore,
          } satisfies FaceDetail;
        })
        .filter((f) => f.probability > 0.75);
    } catch (e) {
      console.warn("[DetectionEngine] BlazeFace detect error:", e);
    }

    /* ── COCO-SSD pass (person bodies) ──────────────────────── */
    let personDetails: PersonDetail[] = [];
    if (this.cocoModel) {
      try {
        const objects = await this.cocoModel.detect(video);
        personDetails = objects
          .filter((o) => o.class === "person" && o.score > 0.5)
          .map((o) => ({ score: o.score, bbox: o.bbox }));
      } catch (e) {
        console.warn("[DetectionEngine] COCO-SSD detect error:", e);
      }
    }

    const faceCount = faceDetails.length;
    const personCount = personDetails.length;

    const avgFaceConf =
      faceCount > 0
        ? faceDetails.reduce((s, f) => s + f.probability, 0) / faceCount
        : 0;
    const avgPersonConf =
      personCount > 0
        ? personDetails.reduce((s, p) => s + p.score, 0) / personCount
        : 0;
    const maxHeadTurn =
      faceCount > 0
        ? Math.max(...faceDetails.map((f) => f.headTurnScore))
        : 0;

    return {
      faceCount,
      personCount,
      faceDetails,
      personDetails,
      multipleFaces: faceCount >= 2,
      backgroundPersonDetected: personCount > faceCount && faceCount >= 1,
      awayFromCamera: faceCount === 0 && personCount >= 1,
      nobodyDetected: faceCount === 0 && personCount === 0,
      confidence: {
        faces: avgFaceConf,
        persons: avgPersonConf,
        headTurn: maxHeadTurn,
      },
      modelStatus: {
        blazeface: this._blazefaceStatus,
        cocoSsd: this._cocoStatus,
      },
    };
  }

  get isReady(): boolean {
    return this._blazefaceStatus === "ready";
  }
  get hasPersonDetection(): boolean {
    return this._cocoStatus === "ready";
  }
  get status() {
    return { blazeface: this._blazefaceStatus, cocoSsd: this._cocoStatus };
  }
}

/** Singleton — one engine instance per browser tab */
export const detectionEngine = new DetectionEngine();
