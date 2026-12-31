import { Layers } from 'lucide-react';
import { AppShell, TactileButton, TopBar } from '../../components/ui';

export function ThemeSelect({ onBack }: { onBack: () => void }) {
  return (
    <AppShell>
      <TopBar label="Temas · Em breve" dotTone="reveal" onBack={onBack} />
      <section className="stage">
        <div className="panel center-stack">
          <div className="shield-orb" style={{ color: 'var(--amber)', borderColor: 'rgba(255,184,0,0.35)', background: 'rgba(255,184,0,0.12)' }}>
            <Layers size={36} strokeWidth={2.2} />
          </div>
          <span className="badge-chip amber">Em breve</span>
          <h1 className="stage-title">Temas Prontos</h1>
          <p className="stage-subtitle" style={{ maxWidth: 260 }}>
            Na próxima etapa vamos montar as listas e os áudios prontos para
            jogar sem precisar gravar nem escrever.
          </p>
        </div>
      </section>
      <div className="dock">
        <TactileButton variant="neutral" size="lg" fullWidth onClick={onBack}>
          Voltar ao início
        </TactileButton>
      </div>
    </AppShell>
  );
}
