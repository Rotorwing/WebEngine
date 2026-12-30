import base91
import gzip
import brotli
import zlib
from time import time

MAX_FILE_SIZE = 1024 * 1024 * 20 # 20 MB

compress_gzip = lambda s: gzip.compress(s) # compress the bytes
compress_brotli = lambda s: brotli.compress(s) # compress the bytes
compress_zlib = lambda s: zlib.compress(s) # compress the bytes

compress = compress_zlib

def compress_bytes(bytes):
    return compress(bytes)

def encode_bytes(bytes):
    return base91.encode(bytes)

def compress_and_encode(bytes):
    return encode_bytes(compress_bytes(bytes))

def js_format(name, data, concat):
    if(concat):
        return f"window.assets['{name}'] += '{data}'";
    else:
        return "if(!window.assets){window.assets={};}\nwindow.assets['"+name+"'] = '"+data+"';"

def split_data(data):
    parts = []
    index = 0
    while index < len(data):
        end = index + MAX_FILE_SIZE
        if end > len(data):
            end = len(data)

        part = data[index:end]
        parts.append(part)
        index += MAX_FILE_SIZE
    return parts

def compressed_chunks_to_js_files(name, js_data_parts):
    js_files = []
    first = True

    for part in js_data_parts:
        js_files.append(js_format(name, part, not first))
        first = False

    return js_files

def write_js_files(dest, name, js_files):
    for i in range(len(js_files)):
        js_file = js_files[i]
        with open(dest + "/" + name+"-"+str(i)+".js", "w") as f:
            f.write(js_file)

def time_str(step_time):
    return "{:.2f} seconds".format(time()-step_time)

files = [
    # ["demoMesh", "./assets/glb/demoMesh-v2.glb"]
    ["buttonMesh", "./assets/glb/button-v5.glb", "./assets/js"],
    ["cubeMesh", "./assets/glb/cube-v3.glb", "./assets/js"],
    ["level1Mesh", "./assets/glb/level1-v6.glb", "./assets/js"]
    ["doorMesh", "./assets/glb/door-v1.glb", "./assets/js"],
    ["portalMesh", "./assets/glb/portal-v1.glb", "./assets/js"],
    ["Havok", "./libs/HavokPhysics.wasm", "./src/physics"],
]

for file in files:
    name = file[0]
    path = file[1]
    dest = file[2]
    with open(path, "rb") as f:
        start_time = time()
        data = f.read()
        start_length = len(data)

        print("Compressing data for: " + name)
        print("Writing to: " + dest)
        print("Starting Length: " + str(len(data)))

        print("Compressing...")
        step_time = time()
        compressed_data = compress_bytes(data)
        print("time: " + time_str(step_time))
        print("Compressed Length: " + str(len(compressed_data)))

        print("Converting to base91...")
        step_time = time()
        encoded_data = encode_bytes(compressed_data)
        print("time: " + time_str(step_time))
        print("Encoded Length: " + str(len(encoded_data)))

        compressed_length = len(encoded_data)

        print("Splitting data into chunks of "+str(MAX_FILE_SIZE)+" bytes...")
        step_time = time()
        split_str_data = split_data(encoded_data)
        print("time: " + time_str(step_time))
        print("Split into "+str(len(split_str_data))+" chunks")

        js_files = compressed_chunks_to_js_files(name, split_str_data)

        print("Writing JS files...")
        step_time = time()
        write_js_files(dest, name, js_files)
        print("time: " + time_str(step_time))

        end_length = sum(len(p) for p in split_str_data)

        print("Done! Total time: " + time_str(start_time))
        print("Compression factor {:.2f}%".format(compressed_length / end_length  * 100))
        print("Compression factor (js strings) {:.2f}%".format(end_length / start_length  * 100))
        print("")

        # js_files = compressed_bytes_to_js_files(data)
        # write_js_files(dest, name, js_files)
        