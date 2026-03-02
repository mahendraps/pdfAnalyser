from sqlalchemy.orm import Session
from fastapi import UploadFile, HTTPException
import models, schemas
from config import get_settings
from botocore.exceptions import NoCredentialsError, BotoCoreError
from urllib.parse import quote, unquote, urlparse
import os

def create_pdf(db: Session, pdf: schemas.PDFRequest):
    db_pdf = models.PDF(name=pdf.name, selected=pdf.selected, file=pdf.file)
    db.add(db_pdf)
    db.commit()
    db.refresh(db_pdf)
    return db_pdf

def read_pdfs(db: Session, selected: bool = None):
    if selected is None:
        return db.query(models.PDF).all()
    else:
        return db.query(models.PDF).filter(models.PDF.selected == selected).all()

def read_pdf(db: Session, id: int):
    return db.query(models.PDF).filter(models.PDF.id == id).first()

def update_pdf(db: Session, id: int, pdf: schemas.PDFUpdateRequest):
    db_pdf = db.query(models.PDF).filter(models.PDF.id == id).first()
    if db_pdf is None:
        return None
    update_data = pdf.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_pdf, key, value)
    db.commit()
    db.refresh(db_pdf)
    return db_pdf

def delete_pdf(db: Session, id: int):
    """Delete a PDF from both database and S3 bucket."""
    settings = get_settings()
    s3_client = settings.get_s3_client()
    bucket = settings.AWS_S3_BUCKET
    
    # Get the PDF record from database
    db_pdf = db.query(models.PDF).filter(models.PDF.id == id).first()
    if db_pdf is None:
        print(f"DEBUG: PDF with ID {id} not found in database")
        return None
    
    print(f"DEBUG: Starting delete for PDF ID {id}: {db_pdf.name}")
    print(f"DEBUG: File URL: {db_pdf.file}")
    print(f"DEBUG: S3 Bucket: {bucket}")
    print(f"DEBUG: AWS Region: {settings.AWS_REGION}")
    print(f"DEBUG: AWS Key provided: {settings.AWS_KEY is not None}")
    print(f"DEBUG: AWS Secret provided: {settings.AWS_SECRET is not None}")
    
    try:
        # Extract S3 key from the file URL
        s3_key = _extract_bucket_key_from_url(db_pdf.file, bucket)
        print(f"DEBUG: Extracted S3 key: {s3_key}")
        
        if s3_key:
            print(f"DEBUG: Attempting to delete S3 object: {bucket}/{s3_key}")
            # Test S3 permissions first
            try:
                # Try to get the object to verify it exists and we have permissions
                s3_client.head_object(Bucket=bucket, Key=s3_key)
                print(f"DEBUG: S3 object exists and permissions verified: {s3_key}")
            except Exception as head_exc:
                print(f"DEBUG: Error checking S3 object existence/permissions: {head_exc}")
                # Continue with deletion anyway, as the object might not exist or we might not have head permissions
            
            # Delete file from S3
            s3_client.delete_object(Bucket=bucket, Key=s3_key)
            print(f"DEBUG: Successfully deleted file from S3: {s3_key}")
            
            # Verify deletion
            try:
                s3_client.head_object(Bucket=bucket, Key=s3_key)
                print(f"DEBUG: WARNING - S3 object still exists after deletion: {s3_key}")
            except Exception as verify_exc:
                print(f"DEBUG: S3 object successfully deleted (head_object failed as expected): {verify_exc}")
        else:
            print(f"DEBUG: Warning: Could not extract S3 key from URL: {db_pdf.file}")
        
        # Delete record from database
        print(f"DEBUG: Deleting database record for ID {id}")
        db.delete(db_pdf)
        db.commit()
        print(f"DEBUG: Successfully deleted PDF ID {id} from database")
        return True
        
    except (NoCredentialsError, BotoCoreError) as exc:
        db.rollback()
        print(f"DEBUG: Error deleting file from S3: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Error deleting file from S3: {exc}"
        ) from exc
    except Exception as exc:
        db.rollback()
        print(f"DEBUG: Error deleting PDF: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Error deleting PDF: {exc}"
        ) from exc

def upload_pdf(db: Session, file: UploadFile, file_name: str):
    settings = get_settings()
    s3_client = settings.get_s3_client()
    BUCKET_NAME = settings.AWS_S3_BUCKET

    try:
        s3_client.upload_fileobj(
            file.file,
            BUCKET_NAME,
            file_name
        )
        safe_key = quote(file_name)
        file_url = f'https://{BUCKET_NAME}.s3.{settings.AWS_REGION}.amazonaws.com/{safe_key}'

        db_pdf = models.PDF(name=file.filename, selected=False, file=file_url)
        db.add(db_pdf)
        db.commit()
        db.refresh(db_pdf)
        return db_pdf
    except (NoCredentialsError, BotoCoreError) as exc:
        raise HTTPException(status_code=500, detail="Error in AWS credentials")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error uploading file to S3: {exc}") from exc


def _build_regional_s3_url(bucket: str, region: str, key: str) -> str:
    safe_key = quote(key, safe="/")
    return f"https://{bucket}.s3.{region}.amazonaws.com/{safe_key}"


def _extract_bucket_key_from_url(file_url: str, bucket: str) -> str | None:
    parsed = urlparse(file_url)
    host = parsed.netloc.lower()
    path = parsed.path.lstrip("/")

    if host in {f"{bucket}.s3.amazonaws.com", f"{bucket}.s3.ap-south-2.amazonaws.com", f"{bucket}.s3.ap-south-1.amazonaws.com", f"{bucket}.s3.eu-west-1.amazonaws.com"}:
        return unquote(path)

    if host == "s3.amazonaws.com" and path.startswith(f"{bucket}/"):
        return unquote(path[len(bucket) + 1:])

    if host.startswith(f"{bucket}.s3.") and host.endswith(".amazonaws.com"):
        return unquote(path)

    return None


def read_all_bucket_files(db: Session, selected: bool = None):
    settings = get_settings()
    s3_client = settings.get_s3_client()
    bucket = settings.AWS_S3_BUCKET
    region = settings.AWS_REGION

    db_pdfs = db.query(models.PDF).all()
    key_to_db_pdf = {}

    for db_pdf in db_pdfs:
        key = _extract_bucket_key_from_url(db_pdf.file, bucket)
        if key:
            key_to_db_pdf[key] = db_pdf

    all_files = []

    try:
        paginator = s3_client.get_paginator("list_objects_v2")
        for page in paginator.paginate(Bucket=bucket):
            for obj in page.get("Contents", []):
                key = obj.get("Key", "")
                if not key or key.endswith("/"):
                    continue

                is_pdf = key.lower().endswith(".pdf")
                file_url = _build_regional_s3_url(bucket, region, key)
                file_name = os.path.basename(key)

                if is_pdf:
                    db_pdf = key_to_db_pdf.get(key)

                    if db_pdf is None:
                        db_pdf = models.PDF(name=file_name, selected=False, file=file_url)
                        db.add(db_pdf)
                        db.flush()
                        key_to_db_pdf[key] = db_pdf

                    if selected is not None and db_pdf.selected != selected:
                        continue

                    if db_pdf.file != file_url:
                        db_pdf.file = file_url

                    all_files.append(
                        schemas.BucketFileResponse(
                            id=db_pdf.id,
                            name=db_pdf.name,
                            selected=db_pdf.selected,
                            file=db_pdf.file,
                            is_pdf=True,
                            readonly=False,
                        )
                    )
                else:
                    all_files.append(
                        schemas.BucketFileResponse(
                            id=None,
                            name=file_name,
                            selected=False,
                            file=file_url,
                            is_pdf=False,
                            readonly=True,
                        )
                    )

        db.commit()
    except (NoCredentialsError, BotoCoreError) as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error listing files from AWS S3 bucket: {exc}",
        ) from exc

    return sorted(all_files, key=lambda x: (x.readonly, x.name.lower()))
