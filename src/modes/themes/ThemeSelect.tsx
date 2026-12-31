import {
  Clapperboard,
  Gamepad2,
  Globe,
  PawPrint,
  Shield,
  Shirt,
  Tag,
  Trophy,
  Tv,
  Utensils,
} from 'lucide-react';
import { AppShell, TopBar } from '../../components/ui';
import {
  THEMES,
  TOTAL_THEME_ITEMS,
  type ThemeDefinition,
  type ThemeIconId,
} from './themes';

function renderThemeIcon(icon: ThemeIconId) {
  const props = { size: 16, strokeWidth: 2.3 };
  switch (icon) {
    case 'trophy':
      return <Trophy {...props} />;
    case 'shirt':
      return <Shirt {...props} />;
    case 'utensils':
      return <Utensils {...props} />;
    case 'globe':
      return <Globe {...props} />;
    case 'tag':
      return <Tag {...props} />;
    case 'paw':
      return <PawPrint {...props} />;
    case 'gamepad':
      return <Gamepad2 {...props} />;
    case 'tv':
      return <Tv {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'clapperboard':
      return <Clapperboard {...props} />;
  }
}

interface ThemeSelectProps {
  onBack: () => void;
  onSelect: (theme: ThemeDefinition) => void;
}

export function ThemeSelect({ onBack, onSelect }: ThemeSelectProps) {
  return (
    <AppShell>
      <TopBar label="Temas · Escolher" dotTone="reveal" onBack={onBack} />

      <section className="stage" style={{ gap: 10 }}>
        <div
          className="row-inline"
          style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}
        >
          <div>
            <div
              className="eyebrow"
              style={{ color: 'var(--amber)', marginBottom: 2 }}
            >
              {THEMES.length} listas · {TOTAL_THEME_ITEMS} nomes
            </div>
            <h1 className="stage-title" style={{ fontSize: 22 }}>
              Escolha um tema
            </h1>
          </div>
        </div>

        <div className="theme-grid">
          {THEMES.map((theme) => (
            <button
              key={theme.id}
              type="button"
              className={`theme-card ${theme.accent}`}
              onClick={() => onSelect(theme)}
            >
              <div className="theme-card-top">
                <span className={`theme-card-icon ${theme.accent}`}>
                  {renderThemeIcon(theme.icon)}
                </span>
                <span className="theme-card-count">{theme.items.length}</span>
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="theme-card-title">{theme.name}</div>
                <div className="theme-card-sub">{theme.subtitle}</div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
