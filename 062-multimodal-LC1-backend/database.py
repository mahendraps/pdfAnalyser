import os
from urllib.parse import quote_plus

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from dotenv import load_dotenv

load_dotenv()

required_env_vars = [
    "DATABASE_USER",
    "DATABASE_PASSWORD",
    "DATABASE_HOST",
    "DATABASE_PORT",
    "DATABASE_NAME",
]
missing = [key for key in required_env_vars if not os.getenv(key)]
if missing:
    raise RuntimeError(
        "Missing required database environment variables: "
        + ", ".join(missing)
    )

user = os.environ["DATABASE_USER"]
password = quote_plus(os.environ["DATABASE_PASSWORD"])
host = os.environ["DATABASE_HOST"]
port = os.environ["DATABASE_PORT"]
db_name = os.environ["DATABASE_NAME"]

SQLALCHEMY_DATABASE_URL = f"postgresql+psycopg2://{user}:{password}@{host}:{port}/{db_name}"

engine = create_engine(SQLALCHEMY_DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()
