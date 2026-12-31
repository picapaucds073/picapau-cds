import { Link } from 'react-router-dom';
import { BrandMark } from '../components/Icon.jsx';

export default function NotFound() {
  return (
    <div className="loading-screen" style={{ textAlign: 'center' }}>
      <BrandMark />
      <h1 style={{ fontSize: 28 }}>Página não encontrada</h1>
      <p>O endereço acessado não existe na plataforma PICAPAU CDs.</p>
      <Link className="btn btn-primary" to="/">
        Voltar para a página inicial
      </Link>
    </div>
  );
}
