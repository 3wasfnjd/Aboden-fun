import json, os, sys, traceback
import soundfile as sf
import torch
from huggingface_hub import hf_hub_download

torch.set_num_threads(os.cpu_count() or 4)
here = os.path.dirname(os.path.abspath(__file__))
cfg = json.load(open(os.path.join(here, "lines.json"), encoding="utf-8"))
out = os.path.join(here, "out")
os.makedirs(out, exist_ok=True)

from f5_tts.model import DiT
from f5_tts.infer.utils_infer import load_model, load_vocoder, preprocess_ref_audio_text
try:
    from habibi_tts.infer.utils_infer import infer_process
    print("infer_process from habibi_tts")
except Exception:
    from f5_tts.infer.utils_infer import infer_process
    print("infer_process from f5_tts")

repo = "NAMAA-Space/NAMAA-Saudi-TTS-V2"
ckpt = hf_hub_download(repo, "model_last.pt")
vocab = hf_hub_download(repo, "vocab.txt")
arch = dict(dim=1024, depth=22, heads=16, ff_mult=2, text_dim=512, conv_layers=4)
model = load_model(DiT, arch, ckpt, vocab_file=vocab, device="cpu").float().eval()
vocoder = load_vocoder(device="cpu")

ref_audio, ref_text = preprocess_ref_audio_text(os.path.join(here, cfg["ref_audio"]), cfg["ref_text"])
ok = 0
for item in cfg["lines"]:
    for speed in cfg.get("speeds", [1.0]):
        name = f"{item['id']}_s{int(speed*100)}"
        try:
            wav, sr, _ = infer_process(ref_audio, ref_text, item["text"], model, vocoder,
                                       nfe_step=cfg.get("nfe", 32), speed=speed, device="cpu")
            sf.write(os.path.join(out, name + ".wav"), wav, sr)
            ok += 1
            print("ok", name, flush=True)
        except TypeError:
            wav, sr, _ = infer_process(ref_audio, ref_text, item["text"], model, vocoder,
                                       nfe_step=cfg.get("nfe", 32), speed=speed)
            sf.write(os.path.join(out, name + ".wav"), wav, sr)
            ok += 1
            print("ok", name, flush=True)
        except Exception:
            traceback.print_exc()
print("generated", ok)
sys.exit(0 if ok else 1)
# retry
