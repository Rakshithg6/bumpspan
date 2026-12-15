from pydantic import BaseModel, validator


class User(BaseModel):
    name: str

    class Config:
        orm_mode = True

    @validator("name")
    def clean(cls, value):
        return value.strip()


def payload(user):
    return user.dict()
