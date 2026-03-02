from sqlalchemy import BigInteger, Boolean, Column, Text
from database import Base


class PDF(Base):
    __tablename__ = "pdfs"

    id = Column(BigInteger, primary_key=True, index=True)
    name = Column(Text, nullable=False)
    file = Column(Text, nullable=False)
    selected = Column(Boolean, nullable=False, default=False)
