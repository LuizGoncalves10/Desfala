import { Keyboard } from 'lucide-react';
import { AppShell, TactileButton, TopBar } from '../../components/ui';
import { MAX_TEXT_LENGTH } from '../../types';

export function TextMode({ onBackHome }: { onBackHome: () => void }) {
  return (
    <AppShell>
      <TopBar label="Digitar · Em breve" dotTone="normal" onBack={onBackHome} />
      <section className="stage">
        <div className="panel center-stack">
          <div className="shield-orb" style={{ color: '#ff7a61', borderColor: 'rgba(255,77,46,0.35)', background: 'rgba(255,77,46,0.12)' }}>
            <Keyboard size={36} strokeWidth={2.2} />
          </div>
          <span className="badge-chip coral">Em breve</span>
          <h1 className="stage-title">Modo Digitar</h1>
          <p className="stage-subtitle" style={{ maxWidth: 260 }}>
            Aqui você vai poder digitar frases de até {MAX_TEXT_LENGTH} caracteres
            para o app gerar a voz invertida sem precisar se afastar.
          </p>
        </div>
      </section>
      <div className="dock">
        <TactileButton variant="neutral" size="lg" fullWidth onClick={onBackHome}>
          Voltar ao início
        </TactileButton>
      </div>
    </AppShell>
  );
}
