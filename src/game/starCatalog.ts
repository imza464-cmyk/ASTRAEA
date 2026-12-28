export type SpectralClass = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M';

export interface RealStarEntry {
  readonly name: string;
  readonly constellation: string;
  /** J2000 Right Ascension in decimal hours [0, 24) */
  readonly raHours: number;
  /** J2000 Declination in degrees [-90, 90] */
  readonly decDeg: number;
  /** Apparent visual magnitude (lower = brighter; Sirius = -1.46) */
  readonly mag: number;
  readonly spectral: SpectralClass;
}

/**
 * Curated subset of the brightest real J2000 stars from the ESA Hipparcos / Gaia catalogs
 * spanning both northern and southern celestial hemispheres (Orion, Centaurus, Crux, Lyra,
 * Scorpius, Cygnus, Ursa Major, Cassiopeia, Taurus, Gemini, Canis Major, etc.).
 */
export const HIPPARCOS_BRIGHT_STARS: readonly RealStarEntry[] = [
  { name: 'Sirius', constellation: 'CMa', raHours: 6.7525, decDeg: -16.7161, mag: -1.46, spectral: 'A' },
  { name: 'Canopus', constellation: 'Car', raHours: 6.3992, decDeg: -52.6957, mag: -0.74, spectral: 'A' },
  { name: 'Alpha Centauri', constellation: 'Cen', raHours: 14.6601, decDeg: -60.834, mag: -0.27, spectral: 'G' },
  { name: 'Arcturus', constellation: 'Boo', raHours: 14.261, decDeg: 19.1824, mag: -0.05, spectral: 'K' },
  { name: 'Vega', constellation: 'Lyr', raHours: 18.6156, decDeg: 38.7837, mag: 0.03, spectral: 'A' },
  { name: 'Capella', constellation: 'Aur', raHours: 5.2782, decDeg: 45.998, mag: 0.08, spectral: 'G' },
  { name: 'Rigel', constellation: 'Ori', raHours: 5.2423, decDeg: -8.2016, mag: 0.13, spectral: 'B' },
  { name: 'Procyon', constellation: 'CMi', raHours: 7.655, decDeg: 5.225, mag: 0.34, spectral: 'F' },
  { name: 'Achernar', constellation: 'Eri', raHours: 1.6286, decDeg: -57.2368, mag: 0.46, spectral: 'B' },
  { name: 'Betelgeuse', constellation: 'Ori', raHours: 5.9195, decDeg: 7.4071, mag: 0.5, spectral: 'M' },
  { name: 'Hadar', constellation: 'Cen', raHours: 14.0637, decDeg: -60.373, mag: 0.61, spectral: 'B' },
  { name: 'Altair', constellation: 'Aql', raHours: 19.8464, decDeg: 8.8683, mag: 0.76, spectral: 'A' },
  { name: 'Acrux', constellation: 'Cru', raHours: 12.4433, decDeg: -63.0991, mag: 0.76, spectral: 'B' },
  { name: 'Aldebaran', constellation: 'Tau', raHours: 4.5987, decDeg: 16.5093, mag: 0.86, spectral: 'K' },
  { name: 'Antares', constellation: 'Sco', raHours: 16.4901, decDeg: -26.432, mag: 0.96, spectral: 'M' },
  { name: 'Spica', constellation: 'Vir', raHours: 13.4199, decDeg: -11.1613, mag: 0.97, spectral: 'B' },
  { name: 'Pollux', constellation: 'Gem', raHours: 7.7553, decDeg: 28.0262, mag: 1.14, spectral: 'K' },
  { name: 'Fomalhaut', constellation: 'PsA', raHours: 22.9608, decDeg: -29.6222, mag: 1.16, spectral: 'A' },
  { name: 'Deneb', constellation: 'Cyg', raHours: 20.6905, decDeg: 45.2803, mag: 1.25, spectral: 'A' },
  { name: 'Mimosa', constellation: 'Cru', raHours: 12.7953, decDeg: -59.6888, mag: 1.25, spectral: 'B' },
  { name: 'Regulus', constellation: 'Leo', raHours: 10.1395, decDeg: 11.9672, mag: 1.39, spectral: 'B' },
  { name: 'Adhara', constellation: 'CMa', raHours: 6.9771, decDeg: -28.9721, mag: 1.5, spectral: 'B' },
  { name: 'Castor', constellation: 'Gem', raHours: 7.5767, decDeg: 31.8883, mag: 1.58, spectral: 'A' },
  { name: 'Shaula', constellation: 'Sco', raHours: 17.5601, decDeg: -37.1038, mag: 1.62, spectral: 'B' },
  { name: 'Bellatrix', constellation: 'Ori', raHours: 5.4189, decDeg: 6.3497, mag: 1.64, spectral: 'B' },
  { name: 'Elnath', constellation: 'Tau', raHours: 5.4382, decDeg: 28.6075, mag: 1.65, spectral: 'B' },
  { name: 'Miaplacidus', constellation: 'Car', raHours: 9.22, decDeg: -69.7172, mag: 1.69, spectral: 'A' },
  { name: 'Alnilam', constellation: 'Ori', raHours: 5.6036, decDeg: -1.2019, mag: 1.69, spectral: 'B' },
  { name: 'Alnair', constellation: 'Gru', raHours: 22.1372, decDeg: -46.961, mag: 1.74, spectral: 'B' },
  { name: 'Alnitak', constellation: 'Ori', raHours: 5.6793, decDeg: -1.9426, mag: 1.77, spectral: 'O' },
  { name: 'Alioth', constellation: 'UMa', raHours: 12.9005, decDeg: 55.9598, mag: 1.77, spectral: 'A' },
  { name: 'Mirfak', constellation: 'Per', raHours: 3.4054, decDeg: 49.8612, mag: 1.79, spectral: 'F' },
  { name: 'Dubhe', constellation: 'UMa', raHours: 11.0621, decDeg: 61.751, mag: 1.79, spectral: 'K' },
  { name: 'Wezen', constellation: 'CMa', raHours: 7.1399, decDeg: -26.3932, mag: 1.83, spectral: 'F' },
  { name: 'Kaus Australis', constellation: 'Sgr', raHours: 18.4029, decDeg: -34.3846, mag: 1.85, spectral: 'B' },
  { name: 'Avior', constellation: 'Car', raHours: 8.3752, decDeg: -59.5095, mag: 1.86, spectral: 'K' },
  { name: 'Alkaid', constellation: 'UMa', raHours: 13.7923, decDeg: 49.3133, mag: 1.86, spectral: 'B' },
  { name: 'Sargas', constellation: 'Sco', raHours: 17.6219, decDeg: -42.9978, mag: 1.87, spectral: 'F' },
  { name: 'Menkalinan', constellation: 'Aur', raHours: 5.9921, decDeg: 44.9474, mag: 1.9, spectral: 'A' },
  { name: 'Atria', constellation: 'TrA', raHours: 16.8111, decDeg: -69.0277, mag: 1.92, spectral: 'K' },
  { name: 'Alhena', constellation: 'Gem', raHours: 6.6285, decDeg: 16.3993, mag: 1.93, spectral: 'A' },
  { name: 'Peacock', constellation: 'Pav', raHours: 20.4275, decDeg: -56.7351, mag: 1.94, spectral: 'B' },
  { name: 'Polaris', constellation: 'UMi', raHours: 2.5303, decDeg: 89.2641, mag: 1.98, spectral: 'F' },
  { name: 'Mirzam', constellation: 'CMa', raHours: 6.3783, decDeg: -17.9559, mag: 1.98, spectral: 'B' },
  { name: 'Alphard', constellation: 'Hya', raHours: 9.4598, decDeg: -8.6586, mag: 1.99, spectral: 'K' },
  { name: 'Hamal', constellation: 'Ari', raHours: 2.1196, decDeg: 23.4624, mag: 2.0, spectral: 'K' },
  { name: 'Diphda', constellation: 'Cet', raHours: 0.7265, decDeg: -17.9866, mag: 2.04, spectral: 'K' },
  { name: 'Nunki', constellation: 'Sgr', raHours: 18.9211, decDeg: -26.2967, mag: 2.05, spectral: 'B' },
  { name: 'Mintaka', constellation: 'Ori', raHours: 5.5334, decDeg: -0.2991, mag: 2.23, spectral: 'O' },
  { name: 'Schedar', constellation: 'Cas', raHours: 0.6751, decDeg: 56.5373, mag: 2.24, spectral: 'K' },
  { name: 'Caph', constellation: 'Cas', raHours: 0.1529, decDeg: 59.1498, mag: 2.28, spectral: 'F' },
  { name: 'Saiph', constellation: 'Ori', raHours: 5.7959, decDeg: -9.6696, mag: 2.09, spectral: 'B' },
];

/**
 * Converts J2000 equatorial coordinates (RA in hours, Dec in degrees)
 * to right-handed 3D Cartesian coordinates on a sphere of given radius.
 */
export function equatorialToCartesian(
  raHours: number,
  decDeg: number,
  radius: number,
): { x: number; y: number; z: number } {
  const raRad = (raHours / 24) * Math.PI * 2;
  const decRad = (decDeg * Math.PI) / 180;
  const cosDec = Math.cos(decRad);
  return {
    x: radius * cosDec * Math.cos(raRad),
    y: radius * Math.sin(decRad),
    z: -radius * cosDec * Math.sin(raRad),
  };
}

/**
 * Physically calibrated O-B-A-F-G-K-M blackbody RGB color (0..1).
 */
export function spectralClassToRgb(spectral: SpectralClass): { r: number; g: number; b: number } {
  switch (spectral) {
    case 'O':
      return { r: 0.62, g: 0.76, b: 1.0 };
    case 'B':
      return { r: 0.74, g: 0.85, b: 1.0 };
    case 'A':
      return { r: 0.94, g: 0.97, b: 1.0 };
    case 'F':
      return { r: 1.0, g: 0.98, b: 0.92 };
    case 'G':
      return { r: 1.0, g: 0.94, b: 0.78 };
    case 'K':
      return { r: 1.0, g: 0.78, b: 0.56 };
    case 'M':
      return { r: 1.0, g: 0.58, b: 0.38 };
  }
}

/**
 * Maps visual magnitude to rendered star point size (Sirius -> ~8.2, mag 2 -> ~4.8).
 */
export function magnitudeToStarSize(mag: number): number {
  const clamped = Math.max(-1.5, Math.min(4.0, mag));
  return Number((4.5 + (2.5 - clamped) * 0.92).toFixed(2));
}
