import { useSession } from '@/lib/session';
import { Home } from '@/screens/Home';
import { Setup } from '@/screens/Setup';
import { SignIn } from '@/screens/SignIn';
import { Surprise } from '@/screens/Surprise';

/** Ana rota hep burası; hangi aşamada olunduğuna oturum karar verir. */
export default function Index() {
  const { me } = useSession();
  if (!me) return <SignIn />;
  if (me.owner && (me.surprise === null || me.first === 'yok')) return <Setup />;
  if (!me.owner && me.first === 'kilitli') return <Surprise />;
  return <Home />;
}
