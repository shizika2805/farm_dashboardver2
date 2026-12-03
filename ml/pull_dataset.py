#!/usr/bin/env python3
"""Download the authenticated farmer's labelled dataset for YOLO classification."""

import argparse
import json
import os
import shutil
import tempfile
from datetime import datetime
from pathlib import Path
from urllib.parse import urljoin

import requests

ROOT = Path(__file__).resolve().parent.parent
SPLITS = ("train", "val", "test")
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}


def load_env():
    values = {}

    for filename in (".env", ".env.local"):
        path = ROOT / filename
        if not path.exists():
            continue

        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue

            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip('"').strip("'")

    for key, value in values.items():
        os.environ.setdefault(key, value)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--base-url",
        default=os.getenv("DATASET_API_URL", "http://127.0.0.1:3000"),
        help="Website base URL",
    )
    parser.add_argument(
        "--output",
        default=str(ROOT / "ml/datasets/crop_health"),
        help="Dataset output directory",
    )
    args = parser.parse_args()

    load_env()

    token = os.getenv("DEVICE_TOKEN")
    if not token:
        raise SystemExit("DEVICE_TOKEN is missing from .env.local")

    base_url = args.base_url.rstrip("/") + "/"
    target = Path(args.output).expanduser().resolve()
    target.parent.mkdir(parents=True, exist_ok=True)

    session = requests.Session()
    session.headers.update({
        "Authorization": f"Bearer {token}",
        "User-Agent": "FarmDashboard-DatasetDownloader/1.0",
    })

    print("Connecting to website:", base_url)

    try:
        response = session.get(
            urljoin(base_url, "api/dataset/export"),
            timeout=(10, 120),
        )
        if response.status_code == 401:
            raise RuntimeError("Device token rejected by dataset export API.")
        response.raise_for_status()
        export = response.json()
    except Exception as error:
        raise SystemExit(f"Dataset export failed: {error}")

    classes = export.get("classes", [])
    images = export.get("images", [])

    if not isinstance(classes, list) or not classes:
        raise SystemExit("Export did not contain a valid class list.")

    if not isinstance(images, list) or not images:
        raise SystemExit(
            "No labelled images found. Upload crop photos in the website first."
        )

    classes = [
        name for name in classes
        if isinstance(name, str)
        and name.replace("_", "").isalnum()
    ]

    if not classes:
        raise SystemExit("No valid class names in dataset export.")

    stage = Path(tempfile.mkdtemp(
        prefix=".crop_health_stage_",
        dir=target.parent,
    ))

    counts = {
        split: {name: 0 for name in classes}
        for split in SPLITS
    }

    downloaded = 0
    skipped = 0
    total = len(images)

    try:
        # Create consistent folder structures for every split.
        for split in SPLITS:
            for class_name in classes:
                (stage / split / class_name).mkdir(
                    parents=True,
                    exist_ok=True,
                )

        for index, item in enumerate(images, start=1):
            class_name = item.get("className")
            split = item.get("split")
            image_id = item.get("id")
            image_url = item.get("url")

            if (
                class_name not in classes
                or split not in SPLITS
                or not image_id
                or not image_url
            ):
                skipped += 1
                continue

            original_name = str(item.get("file", "image.jpg"))
            extension = Path(original_name).suffix.lower()

            if extension not in ALLOWED_EXTENSIONS:
                extension = ".jpg"

            download_url = urljoin(base_url, image_url.lstrip("/"))

            try:
                image_response = session.get(
                    download_url,
                    timeout=(10, 60),
                )

                if image_response.status_code == 401:
                    raise RuntimeError("Dataset image authentication failed.")

                image_response.raise_for_status()
                data = image_response.content

                # Verify actual image bytes.
                is_jpeg = data.startswith(b"\xff\xd8")
                is_png = data.startswith(b"\x89PNG\r\n\x1a\n")

                if not (is_jpeg or is_png):
                    raise RuntimeError("Downloaded file is not a JPEG/PNG.")

                extension = ".jpg" if is_jpeg else ".png"

                destination = (
                    stage
                    / split
                    / class_name
                    / f"{image_id}{extension}"
                )

                destination.write_bytes(data)
                counts[split][class_name] += 1
                downloaded += 1

            except Exception as error:
                raise RuntimeError(
                    f"Failed downloading image {index}/{total}: {error}"
                ) from error

            if index % 20 == 0 or index == total:
                print(
                    f"Downloaded {index}/{total} "
                    f"({downloaded} successful)"
                )

        if downloaded == 0:
            raise RuntimeError("No valid images were downloaded.")

        metadata = {
            "task": "classification",
            "source": "Farm Dashboard dataset export",
            "classes": classes,
            "counts": counts,
            "total_downloaded": downloaded,
            "skipped": skipped,
            "created_at": datetime.now().isoformat(),
            "note": (
                "Image-level labels are used. Optional bounding boxes "
                "are not used for classification training."
            ),
        }

        (stage / "dataset_info.json").write_text(
            json.dumps(metadata, indent=2),
            encoding="utf-8",
        )

        # Preserve an older dataset instead of deleting it.
        backup = None

        if target.exists():
            stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
            backup = target.with_name(
                f"{target.name}.backup-{stamp}"
            )
            target.rename(backup)

        try:
            stage.rename(target)
        except Exception:
            if backup and backup.exists() and not target.exists():
                backup.rename(target)
            raise

        print("\nDATASET DOWNLOAD SUCCESSFUL")
        print("Location:", target)
        print("Downloaded:", downloaded)
        print("Skipped:", skipped)
        print("\nIMAGE COUNTS:")

        for split in SPLITS:
            total_split = sum(counts[split].values())
            print(f"\n{split.upper()}: {total_split}")

            for name, count in counts[split].items():
                if count:
                    print(f"  {name}: {count}")

        if skipped:
            print(f"\nSkipped invalid export entries: {skipped}")

        print("\nExisting dataset backup:", backup or "Not needed")

    except Exception:
        if stage.exists():
            shutil.rmtree(stage)
        raise

    finally:
        session.close()


if __name__ == "__main__":
    main()
