import { connectDb, disconnectDb } from '../db/mongoose';
import { runInstall } from '../seeders';
import { APP_CONFIG } from '@distribuidora/shared';

async function main() {
  const force = process.argv.includes('--force');
  await connectDb();

  try {
    const result = await runInstall(force);
    if (!result.ok) {
      console.error(result.message);
      process.exit(1);
    }
    console.log('\nInstalación completada exitosamente.');
    console.log('--------------------------------------------');
    console.log(`Usuario:    ${APP_CONFIG.DEFAULT_ADMIN_EMAIL}`);
    console.log(`Contraseña: ${APP_CONFIG.DEFAULT_ADMIN_PASSWORD}`);
    console.log('--------------------------------------------');
    console.log('Acceda a /login para ingresar al panel de administración.');
  } finally {
    await disconnectDb();
  }
}

main().catch((err) => {
  console.error('Error durante la instalación:', err);
  process.exit(1);
});
