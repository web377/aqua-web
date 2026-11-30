import { business } from "@content/business";

// Página mínima: solo confirma que la base funciona.
export default function Home() {
  return (
    <main id="contenido" className="flex-1">
      <h1>{business.tradeName}</h1>
    </main>
  );
}
