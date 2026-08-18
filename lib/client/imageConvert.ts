export type ImageConvertTargetFormat = "png" | "jpeg" | "webp";

export const IMAGE_TARGET_MIME_TYPES: Record<ImageConvertTargetFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export const IMAGE_TARGET_EXTENSIONS: Record<ImageConvertTargetFormat, string> = {
  png: "png",
  jpeg: "jpg",
  webp: "webp",
};

export const KNOWN_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "avif"]);

export function getFileExtension(filename: string) {
  const matched = filename.toLowerCase().match(/\.([a-z0-9]+)$/i);
  return matched?.[1] ?? "";
}

export function isLikelyImageFile(file: File) {
  return file.type.startsWith("image/") || KNOWN_IMAGE_EXTENSIONS.has(getFileExtension(file.name));
}

export function detectImageFileFormat(file: File) {
  const mime = file.type.toLowerCase();
  if (mime === "image/jpeg") return "JPEG";
  if (mime === "image/png") return "PNG";
  if (mime === "image/webp") return "WEBP";
  if (mime === "image/gif") return "GIF";
  if (mime === "image/bmp") return "BMP";
  if (mime === "image/svg+xml") return "SVG";
  if (mime === "image/avif") return "AVIF";
  const ext = getFileExtension(file.name);
  if (ext === "jpg" || ext === "jpeg") return "JPEG";
  if (ext) return ext.toUpperCase();
  return "UNKNOWN";
}

export function buildConvertedImageName(filename: string, targetFormat: ImageConvertTargetFormat) {
  const extension = IMAGE_TARGET_EXTENSIONS[targetFormat];
  const basename = filename.replace(/\.[^/.]+$/, "") || "image";
  return `${basename}.${extension}`;
}

export function createUniqueFilename(filename: string, usedNames: Set<string>) {
  if (!usedNames.has(filename)) {
    usedNames.add(filename);
    return filename;
  }

  const matched = filename.match(/^(.*?)(\.[^.]+)?$/);
  const basename = matched?.[1] || "file";
  const extension = matched?.[2] || "";
  let index = 2;
  let candidate = `${basename}-${index}${extension}`;
  while (usedNames.has(candidate)) {
    index += 1;
    candidate = `${basename}-${index}${extension}`;
  }
  usedNames.add(candidate);
  return candidate;
}

export async function loadImageElementFromFile(file: File) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("image_load_failed"));
      element.src = objectUrl;
    });
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function convertImageFile(
  file: File,
  targetFormat: ImageConvertTargetFormat,
  quality: number,
) {
  const image = await loadImageElementFromFile(file);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) {
    throw new Error("invalid_image_size");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("canvas_not_supported");
  }

  if (targetFormat === "jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
  } else {
    context.clearRect(0, 0, width, height);
  }
  context.drawImage(image, 0, 0, width, height);

  const mimeType = IMAGE_TARGET_MIME_TYPES[targetFormat];
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => {
        if (!value) {
          reject(new Error("image_export_failed"));
          return;
        }
        resolve(value);
      },
      mimeType,
      targetFormat === "png" ? undefined : quality,
    );
  });

  if (blob.type && blob.type !== mimeType) {
    throw new Error(`unsupported_target_${targetFormat}`);
  }

  return new File([blob], buildConvertedImageName(file.name, targetFormat), {
    type: mimeType,
    lastModified: Date.now(),
  });
}
