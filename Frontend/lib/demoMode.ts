

export function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}

export const DEMO_FEATURES = {
  
  canEditExam: !isDemoMode(),          
  canPublishResults: !isDemoMode(),    
  canExportResults: !isDemoMode(),     
  canDeleteQuestions: !isDemoMode(),   
  
  
  canManageUsers: !isDemoMode(),       
  canViewAnalytics: !isDemoMode(),     
  
  
  canRetakeExam: !isDemoMode(),        
  canAccessResults: true,              
  
  
  allowedQuestionTypes: isDemoMode() 
    ? ["single_mcq"]                   
    : ["single_mcq", "multiple_mcq", "short_answer", "essay"],  
};
