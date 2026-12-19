// Ids also become file names in local development, so nothing else may pass.
export function isStoryId(id: string) {
  return /^story_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
}
