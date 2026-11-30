/** Calls fictícias da biblioteca, compartilhadas pela tela e pelo MDR OS. Autor: Pedro. */
import { analisarCall } from "../regras/objecoes-calls";
import call01 from "./transcricoes/call-01-fechada.txt?raw";
import call02 from "./transcricoes/call-02-perdida.txt?raw";
import call03 from "./transcricoes/call-03-remarcada.txt?raw";
export const callsIniciais = () => [
  analisarCall("ex-1", "Call fictícia 1 (dermatologia)", call01, "Fechada"),
  analisarCall("ex-2", "Call fictícia 2 (clínica médica)", call02, "Perdida"),
  analisarCall("ex-3", "Call fictícia 3 (pediatria)", call03, "Remarcada"),
];
