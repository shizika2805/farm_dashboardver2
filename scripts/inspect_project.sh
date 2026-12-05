#!/usr/bin/env bash

set -u

ROOT="$(pwd)"
REPORT="$ROOT/project_inspection_report.txt"

{
echo "=================================================="
echo "LOOK UPDRONE - PROJECT INSPECTION REPORT"
echo "Date: $(date)"
echo "Project: $ROOT"
echo "=================================================="

echo
echo "========== 1. PROJECT STRUCTURE =========="

find . -maxdepth 4 -type f \
  -not -path "*/.git/*" \
  -not -path "*/node_modules/*" \
  -not -path "*/.venv/*" \
  -not -path "*/.venv-ml/*" \
  -not -path "*/__pycache__/*" \
  -not -path "*/.next/*" \
  | sort

echo
echo "========== 2. PROJECT CONFIGURATION FILES =========="

find . -maxdepth 4 -type f \
  \( -name "package.json" \
  -o -name "requirements*.txt" \
  -o -name "pyproject.toml" \
  -o -name "vite.config.*" \
  -o -name "next.config.*" \
  -o -name "tsconfig.json" \
  -o -name "Dockerfile" \
  -o -name "docker-compose.yml" \) \
  -not -path "*/node_modules/*" \
  -not -path "*/.git/*" \
  -print

echo
echo "========== 3. ML SERVER AND API REFERENCES =========="

grep -RniE \
"MODEL_SERVER_URL|MODEL_SERVER_TOKEN|MODEL_PATH|MODELS_DIR|localhost:8001|127.0.0.1:8001|/detect|/health|serve_classifiers|serve.py" \
. \
--exclude-dir=.git \
--exclude-dir=node_modules \
--exclude-dir=.venv \
--exclude-dir=.venv-ml \
--exclude-dir=__pycache__ \
--exclude-dir=.next \
--exclude="*.lock" \
--exclude="*.pyc" \
2>/dev/null || true

echo
echo "========== 4. PYTHON SOURCE FILES =========="

find . -type f -name "*.py" \
  -not -path "*/.git/*" \
  -not -path "*/node_modules/*" \
  -not -path "*/.venv/*" \
  -not -path "*/.venv-ml/*" \
  -not -path "*/__pycache__/*" \
  | sort

echo
echo "========== 5. FRONTEND SOURCE FILES =========="

find . -type f \
  \( -name "*.js" -o -name "*.jsx" \
  -o -name "*.ts" -o -name "*.tsx" \) \
  -not -path "*/.git/*" \
  -not -path "*/node_modules/*" \
  -not -path "*/.venv/*" \
  -not -path "*/.venv-ml/*" \
  -not -path "*/.next/*" \
  | sort

echo
echo "========== 6. MODEL FILES =========="

find . -type f \
  \( -name "*.pt" -o -name "*.tflite" \
  -o -name "*.onnx" -o -name "*.h5" \
  -o -name "*.keras" -o -name "*labels*.json" \
  -o -name "class_names.json" \) \
  -not -path "*/.git/*" \
  -not -path "*/node_modules/*" \
  -not -path "*/.venv/*" \
  -not -path "*/.venv-ml/*" \
  -print

echo
echo "========== 7. MODEL FILE SIZES =========="

find ml -type f \
  \( -name "*.pt" -o -name "*.tflite" \
  -o -name "*.onnx" -o -name "*.h5" \
  -o -name "*.keras" \) \
  -exec ls -lh {} \; 2>/dev/null || true

echo
echo "========== 8. LABEL CONFIGURATIONS =========="

find ml -maxdepth 4 -type f \
  \( -name "*labels*.json" -o -name "class_names.json" \) \
  -not -path "*/.venv/*" \
  -not -path "*/.venv-ml/*" \
  -print -exec cat {} \; 2>/dev/null || true

echo
echo "========== 9. ML SOURCE CODE =========="

for FILE in \
  ml/serve.py \
  ml/serve_classifiers.py \
  ml/pipeline.py \
  ml/evaluate.py
do
  if [ -f "$FILE" ]; then
    echo
    echo "----- $FILE -----"
    nl -ba "$FILE"
  fi
done

echo
echo "========== 10. APPLICATION SOURCE CODE =========="

find . -type f \
  \( -name "*.py" -o -name "*.js" \
  -o -name "*.jsx" -o -name "*.ts" \
  -o -name "*.tsx" \) \
  -not -path "*/.git/*" \
  -not -path "*/node_modules/*" \
  -not -path "*/.venv/*" \
  -not -path "*/.venv-ml/*" \
  -not -path "*/__pycache__/*" \
  -not -path "*/.next/*" \
  | while IFS= read -r FILE; do
      case "$FILE" in
        ml/serve.py|ml/serve_classifiers.py|ml/pipeline.py|ml/evaluate.py)
          continue
          ;;
      esac

      echo
      echo "----- $FILE -----"
      nl -ba "$FILE"
    done

echo
echo "========== 11. ENVIRONMENT VARIABLE NAMES =========="

find . -maxdepth 4 -type f \
  \( -name ".env" -o -name ".env.local" \
  -o -name ".env.production" -o -name "*.env" \
  -o -name "*.env.example" \) \
  -not -path "*/.git/*" \
  -not -path "*/node_modules/*" \
  -not -path "*/.venv/*" \
  -not -path "*/.venv-ml/*" \
  -print | while IFS= read -r FILE; do
    echo
    echo "----- $FILE (VALUES REDACTED) -----"
    sed -E \
      's/^([[:space:]]*(export[[:space:]]+)?[^#=]*(TOKEN|SECRET|PASSWORD|KEY|DATABASE_URL)[^=]*=).*/\1[REDACTED]/I' \
      "$FILE"
  done

echo
echo "========== 12. PYTHON ENVIRONMENT =========="

python --version 2>&1 || true
python -m pip show fastapi ultralytics tensorflow tflite-runtime ai-edge-litert 2>&1 || true

echo
echo "========== 13. GIT STATUS =========="

git status --short --branch 2>&1 || true

echo
echo "========== END OF REPORT =========="

} > "$REPORT" 2>&1

echo
echo "Inspection completed."
echo "Report saved to:"
echo "$REPORT"
echo
echo "Report size:"
du -h "$REPORT"
