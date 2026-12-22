declare module "fontkit" {
  type FontFaceFile = {
    familyName?: string;
    variationAxes?: { wght?: { min?: number; max?: number } };
    "OS/2"?: { usWeightClass?: number };
    fonts?: FontFaceFile[];
  };
  export function create(buffer: Buffer): FontFaceFile;
}
