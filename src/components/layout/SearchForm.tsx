import { Search } from "lucide-react";

type SearchFormProps = {
  /** Se usa para enlazar label e input; debe ser único en la página. */
  id: string;
  autoFocus?: boolean;
};

// Formulario GET puro: funciona sin JavaScript y deja la búsqueda en la URL.
export function SearchForm({ id, autoFocus }: SearchFormProps) {
  return (
    <form action="/catalogo" method="get" role="search" className="w-full">
      <label htmlFor={id} className="sr-only">
        Buscar productos
      </label>
      <div className="flex">
        <input
          id={id}
          name="q"
          type="search"
          placeholder="Buscar por nombre o código"
          autoComplete="off"
          autoFocus={autoFocus}
          className="h-11 min-w-0 flex-1 rounded-l-md border border-r-0 border-gray-muted bg-white px-3 text-base text-ink placeholder:text-gray-muted"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-r-md bg-primary text-white focus-visible:outline-primary"
        >
          <Search aria-hidden="true" className="size-5" />
        </button>
      </div>
    </form>
  );
}
