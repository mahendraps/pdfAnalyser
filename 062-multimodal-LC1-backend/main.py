from typing import Union

from fastapi import FastAPI, Depends, Request
from fastapi.responses import PlainTextResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.middleware.cors import CORSMiddleware

# routers: comment out next line till create them
from routers import pdfs

from config import Settings, get_settings

settings = get_settings()

app = FastAPI(title=settings.app_name)

# router: comment out next line till create it
app.include_router(pdfs.router)


origins = settings.get_allowed_origins() or ["http://localhost:3000"]
allow_credentials = "*" not in origins

# CORS configuration, needed for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)


# global http exception handler, to handle errors
@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    print(f"{repr(exc)}")
    return PlainTextResponse(str(exc.detail), status_code=exc.status_code)


@app.get("/")
def read_root(settings: Settings = Depends(get_settings)):
    # print the app_name configuration
    print(settings.app_name)
    return "Hello Multimodal PDF World"


@app.get("/items/{item_id}")
def read_item(item_id: int, q: Union[str, None] = None):
    return {"item_id": item_id, "q": q}
