def check_armstrong(n) :
    ''' 
    An Armstrong number is a number that is equal to the sum of its own digits each raised to the power of the number of digits.
    '''
n=int(input("Enter a number : "))
num=n
total=0
power=len(str(num))
while n>0:
    digit=n%10
    total+= digit ** power
    n=n//10
if total==num:
    print("The given number is armstrong number")
else :
    print("Not an armstrong number")
    