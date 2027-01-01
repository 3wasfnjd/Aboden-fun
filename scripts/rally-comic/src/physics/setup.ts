/** وزنيات السيارة: نفس السيارة بضبط ثاني للثقل والتماسك. يختارها اللاعب من الإعدادات.
 *
 *  آلية الوزن: اللفة تنقل الوزن للجنب الخارجي بمقدار (الكتلة × التسارع الجانبي × ارتفاع الثقل ÷ عرض السيارة). إذا وصل النقل لكل الوزن ارتفعت الكفرات الداخلية،
 *  وهذا يصير لما التسارع الجانبي (بالجاذبية) يتعدى نصف العرض ÷ ارتفاع الثقل. ونفس الرقم هو ظل زاوية التوازن على كفرين. */
export type SetupId = 'normal' | 'ski' | 'drift' | 'chase';
export interface Tune {
  /** تماسك الجنب: عادي، وهي تنزلق، وهي تنزلق مع البنزين، ومع زر التفحيط. أكبر = تمسك أكثر */ grip: number; slide: number; power: number; hand: number; /** من أي سرعة جانبية تبدأ تنزلق */ at: number;
  /** أقصى تسارع جانبي بالجاذبية، ٠ = بدون حد */ most: number; /** سرعة اللف، وزيادة زاوية التفحيط، وكم تضيع من السرعة وهي تنزلق */ turn: number; angle: number; loss: number;
  kick: number; top: number; brake: number; /** كم من نقل الوزن يوصل للهيكل: ١ = كامل */ roll: number; dive: number;
  /** نصف العرض ÷ ارتفاع الثقل؛ ٠ = ثقل السيارة الأصلي */ stable: number; /** ارتفاع الثقل بالنسبة للأصلي */ cg: number; heavy: number; bar: number; soft: number; /** ترتفع على كفرين من الدركسون */ ski: boolean;
}
const NORMAL: Tune = { grip: 1, slide: 2.6, power: 2.6, hand: 1.1, at: 3.5, most: 0, turn: 1, angle: 0, loss: 1, kick: 1, top: 1, brake: 1, roll: .42, dive: .5, stable: 0, cg: 1, heavy: 1, bar: 1, soft: 1, ski: false };
export const SETUPS: { id: SetupId; title: string; text: string; tune: Tune }[] = [
  { id: 'normal', title: 'عادية', text: 'ضبط السيارة الأصلي.', tune: NORMAL },
  // الثقل مرفوع والميزان مرتخي: اللفة القوية ترفع الجنب الداخلي
  { id: 'ski', title: 'كفرين', text: 'لف يمين ثم يسار بقوة وأنت ماشي لين ترتفع، ووازنها بالدركسون.', tune: { ...NORMAL, most: 1.25, turn: .72, kick: .92, roll: 1, dive: .32, stable: .85, bar: 0, soft: 1.15, ski: true } },
  // المؤخرة ترخي بدري وتكمل مع البنزين، والزاوية أوسع
  { id: 'drift', title: 'تفحيط', text: 'المؤخرة تفلت من الدركسون والبنزين، والزاوية أوسع وأطول.', tune: { ...NORMAL, grip: .82, slide: 2.1, power: 1.25, hand: .85, at: 2.1, turn: 1.14, angle: .20, loss: .62, kick: 1.14, roll: .50, dive: .55, heavy: .95, bar: 1.6, soft: .95 } },
  // ثابتة وثقيلة: تمسك الأرض وتفرمل أقوى وتدف اللي قدامها
  { id: 'chase', title: 'مطاردة', text: 'تمسك الأرض، أسرع وأثقل في الصدم، وفراملها أقوى.', tune: { ...NORMAL, grip: 1.35, slide: 4.4, power: 4.4, hand: 1.5, at: 5, turn: 1.06, kick: 1.12, top: 1.07, brake: 1.28, roll: .30, dive: .40, cg: .88, heavy: 1.18, bar: 2.5, soft: .80 } },
];
const KEY = 'aboden.rally.setup', find = (id: string | null) => SETUPS.find(s => s.id === id) ?? SETUPS[0];
let now = SETUPS[0]; try { now = find(localStorage.getItem(KEY)); } catch { /* خارج المتصفح */ }
/** الوزنية الحالية */ export const setup = () => now;
/** يبدل الوزنية. بعدها لازم useVehicle و refit */ export function setSetup(id: string) { now = find(id); try { localStorage.setItem(KEY, now.id); } catch { /* نافذة خاصة */ } }
export { NORMAL };
