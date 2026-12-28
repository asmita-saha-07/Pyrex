export function formatQuestionTypeLabel(qtype: string): string {
  switch (qtype) {
    case 'mcq':
      return 'Multiple Choice';
    case 'fill_blank':
      return 'Fill in the Blank';
    case 'output_prediction':
      return 'Output Prediction';
    case 'debugging':
      return 'Debugging';
    case 'code':
      return 'Code Quest';
    default:
      return qtype.toUpperCase();
  }
}
