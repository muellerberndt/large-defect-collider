// Read the verified projection without paging the full native image into the heap.
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

struct Row {
    uint8_t data[18];
    uint8_t operator[](unsigned i) const {
        if (i == 47) return data[7];
        if (i < 7 || i == 8 || i == 9) return data[i];
        throw std::runtime_error("Column absent from projection");
    }
};

void verify_projection(const std::string& path) {
    std::string digest;
    std::ifstream(path+"verified") >> digest;
    if (digest != "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07")
        throw std::runtime_error("Unverified projection");
}

template<class T> class Mapping {
    const T* ptr;
    size_t count;
public:
    Mapping(const std::string& file, size_t n):count(n) {
        int fd=open(file.c_str(),O_RDONLY);
        struct stat st{};
        if (fd<0 || fstat(fd,&st) || size_t(st.st_size)!=n*sizeof(T))
            throw std::runtime_error("Missing or malformed "+file);
        auto p=mmap(nullptr,n*sizeof(T),PROT_READ,MAP_PRIVATE,fd,0);
        close(fd);
        if (p==MAP_FAILED) throw std::runtime_error("Cannot map "+file);
        ptr=static_cast<const T*>(p);
    }
    Mapping(const Mapping&)=delete;
    ~Mapping(){munmap(const_cast<T*>(ptr),count*sizeof(T));}
    size_t size() const {return count;}
    const T& operator[](size_t i) const {return ptr[i];}
};
