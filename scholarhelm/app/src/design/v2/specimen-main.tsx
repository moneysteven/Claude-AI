// Entry point for the component sheet only (vite.specimen.config.ts).
import { createRoot } from 'react-dom/client';
import '../../styles.css';
import { Specimen } from './Specimen';

createRoot(document.getElementById('root')!).render(<Specimen />);
