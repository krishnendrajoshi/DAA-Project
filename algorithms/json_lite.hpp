// algorithms/json_lite.hpp
// Minimal self-contained JSON parser and serializer (C++17, zero dependencies)
// Used by the DAA algorithm executables for safe stdin/stdout JSON IPC.

#ifndef JSON_LITE_HPP
#define JSON_LITE_HPP

#include <cctype>
#include <cmath>
#include <cstdlib>
#include <iomanip>
#include <sstream>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

namespace jlite {

struct Value {
    enum Type { Null, Bool, Number, String, Array, Object };

    Type type = Null;
    bool boolVal = false;
    double numVal = 0.0;
    std::string strVal;
    std::vector<Value> arrVal;
    std::unordered_map<std::string, Value> objVal;
    std::vector<std::string> objKeys; // preserves insertion order for clean output

    Value() : type(Null) {}
    static Value makeNull() { return Value(); }
    static Value makeBool(bool b) { Value v; v.type = Bool; v.boolVal = b; return v; }
    static Value makeNumber(double n) { Value v; v.type = Number; v.numVal = n; return v; }
    static Value makeString(std::string s) { Value v; v.type = String; v.strVal = std::move(s); return v; }
    static Value makeArray() { Value v; v.type = Array; return v; }
    static Value makeObject() { Value v; v.type = Object; return v; }

    bool isNull() const { return type == Null; }
    bool isBool() const { return type == Bool; }
    bool isNumber() const { return type == Number; }
    bool isString() const { return type == String; }
    bool isArray() const { return type == Array; }
    bool isObject() const { return type == Object; }

    bool has(const std::string& key) const {
        return type == Object && objVal.find(key) != objVal.end();
    }

    const Value& get(const std::string& key) const {
        static const Value kNull;
        if (type != Object) return kNull;
        auto it = objVal.find(key);
        return (it == objVal.end()) ? kNull : it->second;
    }

    std::string asString(const std::string& fallback = "") const {
        return (type == String) ? strVal : fallback;
    }

    double asDouble(double fallback = 0.0) const {
        return (type == Number) ? numVal : fallback;
    }

    int asInt(int fallback = 0) const {
        return (type == Number) ? static_cast<int>(std::llround(numVal)) : fallback;
    }

    long long asLong(long long fallback = 0) const {
        return (type == Number) ? std::llround(numVal) : fallback;
    }

    bool asBool(bool fallback = false) const {
        return (type == Bool) ? boolVal : fallback;
    }

    void push(Value v) {
        if (type != Array) { type = Array; arrVal.clear(); }
        arrVal.push_back(std::move(v));
    }

    void set(const std::string& key, Value v) {
        if (type != Object) { type = Object; objVal.clear(); objKeys.clear(); }
        if (objVal.find(key) == objVal.end()) {
            objKeys.push_back(key);
        }
        objVal[key] = std::move(v);
    }
};

class Parser {
public:
    explicit Parser(const std::string& input) : s_(input), pos_(0) {}

    Value parse() {
        skipWs();
        Value v = parseValue();
        skipWs();
        if (pos_ != s_.size()) {
            throw std::runtime_error("Unexpected trailing characters in JSON input");
        }
        return v;
    }

private:
    const std::string& s_;
    size_t pos_;

    void skipWs() {
        while (pos_ < s_.size() && std::isspace(static_cast<unsigned char>(s_[pos_]))) {
            ++pos_;
        }
    }

    char peek() const {
        return (pos_ < s_.size()) ? s_[pos_] : '\0';
    }

    void expect(char c) {
        if (peek() != c) {
            throw std::runtime_error(std::string("Expected '") + c + "' in JSON input");
        }
        ++pos_;
    }

    Value parseValue() {
        skipWs();
        char c = peek();
        if (c == '{') return parseObject();
        if (c == '[') return parseArray();
        if (c == '"') return Value::makeString(parseString());
        if (c == 't') return parseLiteral("true", Value::makeBool(true));
        if (c == 'f') return parseLiteral("false", Value::makeBool(false));
        if (c == 'n') return parseLiteral("null", Value::makeNull());
        if (c == '-' || std::isdigit(static_cast<unsigned char>(c))) return parseNumber();
        throw std::runtime_error("Invalid JSON value");
    }

    Value parseLiteral(const char* lit, Value val) {
        size_t i = 0;
        while (lit[i] != '\0') {
            if (peek() != lit[i]) {
                throw std::runtime_error(std::string("Invalid literal, expected ") + lit);
            }
            ++pos_;
            ++i;
        }
        return val;
    }

    std::string parseString() {
        expect('"');
        std::string out;
        while (pos_ < s_.size()) {
            char c = s_[pos_++];
            if (c == '"') return out;
            if (c == '\\') {
                if (pos_ >= s_.size()) throw std::runtime_error("Unterminated escape sequence");
                char e = s_[pos_++];
                switch (e) {
                    case '"': out.push_back('"'); break;
                    case '\\': out.push_back('\\'); break;
                    case '/': out.push_back('/'); break;
                    case 'b': out.push_back('\b'); break;
                    case 'f': out.push_back('\f'); break;
                    case 'n': out.push_back('\n'); break;
                    case 'r': out.push_back('\r'); break;
                    case 't': out.push_back('\t'); break;
                    case 'u': {
                        if (pos_ + 4 > s_.size()) throw std::runtime_error("Invalid unicode escape");
                        unsigned int code = 0;
                        for (int i = 0; i < 4; ++i) {
                            char h = s_[pos_++];
                            code <<= 4;
                            if (h >= '0' && h <= '9') code |= (h - '0');
                            else if (h >= 'a' && h <= 'f') code |= (h - 'a' + 10);
                            else if (h >= 'A' && h <= 'F') code |= (h - 'A' + 10);
                            else throw std::runtime_error("Invalid hex digit in unicode escape");
                        }
                        if (code <= 0x7F) {
                            out.push_back(static_cast<char>(code));
                        } else if (code <= 0x7FF) {
                            out.push_back(static_cast<char>(0xC0 | (code >> 6)));
                            out.push_back(static_cast<char>(0x80 | (code & 0x3F)));
                        } else {
                            out.push_back(static_cast<char>(0xE0 | (code >> 12)));
                            out.push_back(static_cast<char>(0x80 | ((code >> 6) & 0x3F)));
                            out.push_back(static_cast<char>(0x80 | (code & 0x3F)));
                        }
                        break;
                    }
                    default: throw std::runtime_error("Unsupported escape character");
                }
            } else {
                out.push_back(c);
            }
        }
        throw std::runtime_error("Unterminated string in JSON input");
    }

    Value parseNumber() {
        size_t start = pos_;
        if (peek() == '-') ++pos_;
        if (peek() == '0') {
            ++pos_;
        } else if (std::isdigit(static_cast<unsigned char>(peek()))) {
            while (std::isdigit(static_cast<unsigned char>(peek()))) ++pos_;
        } else {
            throw std::runtime_error("Invalid number format in JSON");
        }
        if (peek() == '.') {
            ++pos_;
            if (!std::isdigit(static_cast<unsigned char>(peek()))) {
                throw std::runtime_error("Invalid fraction in JSON number");
            }
            while (std::isdigit(static_cast<unsigned char>(peek()))) ++pos_;
        }
        if (peek() == 'e' || peek() == 'E') {
            ++pos_;
            if (peek() == '+' || peek() == '-') ++pos_;
            if (!std::isdigit(static_cast<unsigned char>(peek()))) {
                throw std::runtime_error("Invalid exponent in JSON number");
            }
            while (std::isdigit(static_cast<unsigned char>(peek()))) ++pos_;
        }
        double val = std::strtod(s_.substr(start, pos_ - start).c_str(), nullptr);
        return Value::makeNumber(val);
    }

    Value parseArray() {
        expect('[');
        Value arr = Value::makeArray();
        skipWs();
        if (peek() == ']') { ++pos_; return arr; }
        while (true) {
            arr.push(parseValue());
            skipWs();
            if (peek() == ']') { ++pos_; return arr; }
            expect(',');
        }
    }

    Value parseObject() {
        expect('{');
        Value obj = Value::makeObject();
        skipWs();
        if (peek() == '}') { ++pos_; return obj; }
        while (true) {
            skipWs();
            std::string key = parseString();
            skipWs();
            expect(':');
            obj.set(key, parseValue());
            skipWs();
            if (peek() == '}') { ++pos_; return obj; }
            expect(',');
        }
    }
};

inline Value parse(const std::string& input) {
    Parser p(input);
    return p.parse();
}

inline void writeEscaped(std::ostringstream& os, const std::string& s) {
    os << '"';
    for (unsigned char c : s) {
        switch (c) {
            case '"': os << "\\\""; break;
            case '\\': os << "\\\\"; break;
            case '\b': os << "\\b"; break;
            case '\f': os << "\\f"; break;
            case '\n': os << "\\n"; break;
            case '\r': os << "\\r"; break;
            case '\t': os << "\\t"; break;
            default:
                if (c < 0x20) {
                    os << "\\u" << std::hex << std::setw(4) << std::setfill('0') << static_cast<int>(c) << std::dec;
                } else {
                    os << static_cast<char>(c);
                }
        }
    }
    os << '"';
}

inline void stringifyInto(std::ostringstream& os, const Value& v) {
    switch (v.type) {
        case Value::Null: os << "null"; break;
        case Value::Bool: os << (v.boolVal ? "true" : "false"); break;
        case Value::Number: {
            if (!std::isfinite(v.numVal)) {
                os << "null";
            } else if (std::floor(v.numVal) == v.numVal && std::fabs(v.numVal) < 1e15) {
                os << static_cast<long long>(v.numVal);
            } else {
                os << std::setprecision(8) << v.numVal;
            }
            break;
        }
        case Value::String: writeEscaped(os, v.strVal); break;
        case Value::Array: {
            os << '[';
            for (size_t i = 0; i < v.arrVal.size(); ++i) {
                if (i > 0) os << ',';
                stringifyInto(os, v.arrVal[i]);
            }
            os << ']';
            break;
        }
        case Value::Object: {
            os << '{';
            for (size_t i = 0; i < v.objKeys.size(); ++i) {
                if (i > 0) os << ',';
                writeEscaped(os, v.objKeys[i]);
                os << ':';
                stringifyInto(os, v.objVal.at(v.objKeys[i]));
            }
            os << '}';
            break;
        }
    }
}

inline std::string stringify(const Value& v) {
    std::ostringstream os;
    stringifyInto(os, v);
    return os.str();
}

} // namespace jlite

#endif // JSON_LITE_HPP
