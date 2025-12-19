export interface StoryPage {
  pageNumber: number;
  text: string;
  imagePrompt: string;
}

export interface StoryStructure {
  title: string;
  visualStyle: string;
  characterDescription: string;
  coverImagePrompt: string;
  pages: StoryPage[];
}

export enum AppState {
  INPUT = 'INPUT',
  GENERATING_STORY = 'GENERATING_STORY',
  READING = 'READING',
  ERROR = 'ERROR',
}