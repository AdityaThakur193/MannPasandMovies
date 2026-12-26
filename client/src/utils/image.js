// Shrinks a photo to a small square so it fits the server's upload limit.
export const resizeAvatar = async (file, size = 256) => {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.getContext('2d').drawImage(
    bitmap,
    (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
    0, 0, size, size
  );
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
};
