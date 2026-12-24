import SiteInfo from '@/components/SiteInfo';
import Booth from '@/features/booth/Booth';

export default function HomePage() {
  return (
    <>
      <main>
        <Booth />
      </main>
      <SiteInfo />
    </>
  );
}
