export type Banner = {
  id: string;
  desktop: { src: string; width: 1920; height: 640 };
  mobile: { src: string; width: 1080; height: 1350 };
  alt: string;
  title: string;
  cta?: { label: string; href: string };
};

// Se llena con los banners provisionales de Sthena y luego con los de la clienta.
// Si está vacío, el inicio no muestra el carrusel.
export const banners: Banner[] = [];
