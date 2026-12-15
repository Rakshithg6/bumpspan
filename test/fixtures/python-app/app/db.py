from sqlalchemy import create_engine

engine = create_engine("sqlite://")


def rows():
    return engine.execute("select 1")
