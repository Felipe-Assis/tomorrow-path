// O link discreto para /comecar nos estados vazios e em Ajustes (R-2 itens 3 e 4).
import { Link } from "react-router-dom";
import "./Comecar.css";

export default function StartLink() {
  return <Link className="start-link" to="/comecar">Ver como começar</Link>;
}
