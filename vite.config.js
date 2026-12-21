import { viteSingleFile } from 'vite-plugin-singlefile';

// Todo queda dentro de dist/index.html: se abre con doble clic, sin servidor ni internet.
export default { base: './', plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 2000 } };
