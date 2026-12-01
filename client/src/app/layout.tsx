import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import { AuthProvider } from '@/store/AuthContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'InterviewAI – practise interviews with an AI interviewer',
  description: 'Role-specific technical, HR and behavioural mock interviews with structured feedback and progress tracking.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <Navbar />
          <main>{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
