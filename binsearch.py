def binary_search(arr,ele):
    first=0
    last=len(arr)-1
    while last>=first:
        mid=(first+last)//2
        if(ele==arr[mid]):
            return True
        elif (ele>arr[mid]):
            first=mid+1
        else:
            last=mid-1
    return False
n=int(input("Enter the no of elements : "))
arr=list(map(int,input("Enter the elements of array :").split()))
arr.sort()
ele=int(input("Enter the element to be searched : "))
print("Found" if binary_search(arr,ele)==True else "Not Found")
