import numpy as np


def clean(values):
    return np.where(np.isnan(values), np.NaN, np.float_(values))
