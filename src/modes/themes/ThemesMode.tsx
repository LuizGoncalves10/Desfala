import { ThemeSelect } from './ThemeSelect';

export function ThemesMode({ onBackHome }: { onBackHome: () => void }) {
  return <ThemeSelect onBack={onBackHome} />;
}
