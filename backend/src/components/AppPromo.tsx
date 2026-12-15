import { PLAY_URL } from '@/lib/web';

export default function AppPromo() {
  return (
    <div className="promo">
      <strong>📲 समाचारग्राम ऐप में और भी आसान</strong>
      <div className="small">एक-एक खबर स्वाइप करें, बुकमार्क करें, बड़े अक्षर और ऑफ़लाइन पढ़ाई।</div>
      <a className="btn" href={PLAY_URL}>Google Play से डाउनलोड करें</a>
    </div>
  );
}
