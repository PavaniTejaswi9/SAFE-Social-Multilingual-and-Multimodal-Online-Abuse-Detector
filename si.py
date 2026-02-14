p=int(input("Enter the pricipal amt : "))
t=int(input("Enter the rate of intrest : "))
r=int(input("Enter the time : "))
print(int((p*t*r)/100))
res = lambda p,t,r :(p*t*r)/100
print(res(p,t,r))