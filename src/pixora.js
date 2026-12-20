// The snippets are literal excerpts, with their common indentation removed.
// A commit permalink keeps every line number stable when Pixora changes.
export const revision = '387aeb9c60b2664945312617a20e7f630d201462';
export const steps = [
  {
    id: 'react',
    skill: 'React',
    title: 'Bookmark an image',
    summary: 'When you save an image in Pixora, React tracks its index so only that bookmark shows a spinner.',
    status: 'React · Bookmark selected',
    file: 'frontend/src/Component/AI/PixoraAI.jsx',
    start: 105,
    lines: [
      "setCollectionLoaderSet(prev => {",
      "  const newSet = new Set(prev);",
      "  newSet.add(idx);",
      "  return newSet;",
      "})"
    ]
  },
  {
    id: 'node',
    skill: 'Node.js',
    title: 'Upload the image',
    summary: 'The Express route reads the user ID and uploads the image to that user’s Cloudinary folder.',
    status: 'Node.js · Uploading image',
    file: 'backend/app.js',
    start: 165,
    lines: [
      "const { base64Image, userId } = req.body;",
      "const result = await cloudinary.uploader.upload(base64Image, {",
      "    folder: userId,",
      "});"
    ]
  },
  {
    id: 'mongodb',
    skill: 'MongoDB',
    title: 'Update the collection',
    summary: 'MongoDB adds the URL, ID and image size to the user’s collection. The first save creates it.',
    status: 'MongoDB · Adding to collection',
    file: 'backend/app.js',
    start: 177,
    lines: [
      "const resDB = await Collection.findOneAndUpdate({",
      "    _id: userId,",
      "}, { $push: { collection: obj } }, { upsert: true, new: true })"
    ]
  }
];

export function sourceLink(step) {
  const last = step.start + step.lines.length - 1;
  return 'https://github.com/bhupendra700/Pixora/blob/' + revision + '/' +
    step.file + '#L' + step.start + '-L' + last;
}
