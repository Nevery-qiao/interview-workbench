import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from companion import library as L
from companion import lint_card as lint

lib = json.loads((root / "desktop/demo.json").read_text(encoding="utf8"))
payload = L.compile_library(lib)
cs = {x["card_id"]: x for x in lib["cards"]}
rules = lint.load_banned_rules()
issues = [msg for card in cs.values() for msg in lint.lint_card(card, rules, all_cards_by_id=cs)]
issues += lint.lint_faq_layer(
    L.faq_layer(lib), rules, cs, resume_ids={r["id"] for r in lib["resumes"]}
)
if issues:
    sys.exit("\n".join(issues))
print("Verified demo: cards, complex topics, references, study plan, resume catalog")
