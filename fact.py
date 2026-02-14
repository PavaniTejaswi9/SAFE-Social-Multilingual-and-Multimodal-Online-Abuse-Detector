''' facto(n):
    if n==0 or n==1:
        return 1
    else :
        return n*facto(n-1)
n=int(input("Enter a number : "))
print(facto(n))'''
import math
n=6
print(math.factorial(n))
import numpy as np
n=8
print(np.prod(range(1,n+1)))
f=1
for i in range(1,n+1):
    f*=i
print(f)