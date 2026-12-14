#include <jni.h>
#include <dlfcn.h>
#include <string>
#include <fstream>
#include <sstream>
#include <android/log.h>
#include "zygisk.hpp"

#define LOGD(...) __android_log_print(ANDROID_LOG_DEBUG, "LibInjector", __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, "LibInjector", __VA_ARGS__)

using namespace zygisk;

static const char* MODULE_DIR = "/data/adb/modules/libinjector";

class InjectorModule : public ModuleBase {
private:
    Api* api = nullptr;
    JNIEnv* env = nullptr;
    bool is_target = false;
    std::string target_pkg;

    std::string read_file(const std::string& path) {
        std::ifstream f(path);
        if (!f.is_open()) return "";
        std::stringstream ss;
        ss << f.rdbuf();
        return ss.str();
    }

    std::string trim(const std::string& s) {
        size_t start = s.find_first_not_of(" \n\r\t");
        if (start == std::string::npos) return "";
        size_t end = s.find_last_not_of(" \n\r\t");
        return s.substr(start, end - start + 1);
    }

    void load_libs() {
        std::string config_path = std::string(MODULE_DIR) + "/config.txt";
        std::string config = read_file(config_path);
        if (config.empty()) {
            LOGD("config.txt empty or missing");
            return;
        }
        std::istringstream stream(config);
        std::string line;
        int loaded = 0;
        while (std::getline(stream, line)) {
            line = trim(line);
            if (line.empty()) continue;
            if (line[0] != '/') {
                LOGD("Skipping relative path: %s", line.c_str());
                continue;
            }
            LOGD("Loading: %s", line.c_str());
            void* handle = dlopen(line.c_str(), RTLD_NOW | RTLD_GLOBAL);
            if (handle) {
                LOGD("Success: %s", line.c_str());
                loaded++;
            } else {
                LOGE("Failed: %s | %s", line.c_str(), dlerror());
            }
        }
        LOGD("Injection done. %d lib(s) loaded", loaded);
    }

public:
    void onLoad(Api* api_, JNIEnv* env_) override {
        api = api_;
        env = env_;
        LOGD("onLoad called");
    }

    void preAppSpecialize(AppSpecializeArgs* args) override {
        if (!args->nice_name) return;
        const char* proc = env->GetStringUTFChars(args->nice_name, nullptr);
        std::string proc_str(proc);
        env->ReleaseStringUTFChars(args->nice_name, proc);
        std::string target_path = std::string(MODULE_DIR) + "/target.txt";
        target_pkg = trim(read_file(target_path));
        if (target_pkg.empty()) {
            LOGD("No target package set");
            return;
        }
        if (proc_str == target_pkg || proc_str.rfind(target_pkg + ":", 0) == 0) {
            is_target = true;
            LOGD("Target matched: %s", proc_str.c_str());
        }
    }

    void postAppSpecialize(const AppSpecializeArgs*) override {
        if (!is_target) return;
        LOGD("Injecting into target process");
        load_libs();
    }
};

REGISTER_ZYGISK_MODULE(InjectorModule)
