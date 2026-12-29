import { Link } from 'react-router-dom';
import DecryptedText from '../components/reactbits/DecryptedText.jsx';

export default function NotFound() {
  return (
    <div className="page page--narrow notfound">
      <h1 className="pagehead__title"><DecryptedText text="404: no such page" animateOn="view" speed={45} maxIterations={14} /></h1>
      <p>That page doesn’t exist, or it moved. The rooms are still open.</p>
      <Link to="/rooms" className="btn">Go to the rooms</Link>
    </div>
  );
}
