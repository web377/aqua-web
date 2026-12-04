// Publicaciones que se muestran en el inicio, en este orden. No se guarda
// ninguna imagen: solo los enlaces. Sin publicaciones, la sección no se muestra.
import { business } from "./business";

export type PostInstagram = { url: string; tipo: "publicacion" | "reel" };

export const instagram: {
  perfil: { url: string; usuario: string };
  posts: PostInstagram[];
} = {
  perfil: { url: business.instagram.url, usuario: business.instagram.handle },
  posts: [
    { url: "https://www.instagram.com/p/Df7_J8LHYbZ/", tipo: "publicacion" },
    { url: "https://www.instagram.com/reel/De9hM4PxK5X/", tipo: "reel" },
    { url: "https://www.instagram.com/reel/Dez-GpcxQv3/", tipo: "reel" },
  ],
};
