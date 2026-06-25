import type { Metadata } from 'next';
import '@fortawesome/fontawesome-free/css/all.min.css';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import { Toast } from '@/components/Toast';

export const metadata: Metadata = {
  title: 'La Distribuidora',
  description: 'Gestión mayorista - Necochea',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <body>
        <AppProvider>
          {children}
          <Toast />
        </AppProvider>
      </body>
    </html>
  );
}
