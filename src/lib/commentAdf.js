export const buildMentionCommentAdf = (text = 'Được mention trong request') => ({
  version: 1,
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [{ type: 'text', text }],
    },
  ],
});
