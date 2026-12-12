import os

import boto3
import psycopg
from dotenv import load_dotenv

load_dotenv("../../.env")  # single root env

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    print("db ok:", conn.execute("select 1").fetchone())

s3 = boto3.client(
    "s3",
    endpoint_url=os.environ["S3_ENDPOINT"],
    aws_access_key_id=os.environ["MINIO_ROOT_USER"],
    aws_secret_access_key=os.environ["MINIO_ROOT_PASSWORD"],
)
print("buckets:", [b["Name"] for b in s3.list_buckets()["Buckets"]])
