import "server-only";
// Puerta de entrada de la aplicación a Ribi: lee las variables del servidor y
// comparte un cliente (y su token) mientras viva el proceso.

import { crearClienteRibi, type ClienteRibi } from "./cliente";
import { leerConexion } from "./config";

let cliente: ClienteRibi | null = null;

export function clienteRibi(): ClienteRibi {
  cliente ??= crearClienteRibi(leerConexion(process.env));
  return cliente;
}
