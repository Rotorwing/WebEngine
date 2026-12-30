class Material {
    constructor(name, engine, shader){
        this._engine = engine;
        this._shader = shader;
        this._name = name;

        this._isDeferred = true;

        // this._bindGroupLayout = null;
        this._bindGroup = null;

        this._uniforms = {};
        this._textures = {};

        this.uniformIndex = 0;
        this._dirtyUniforms = true;

        // this._buildUniforms();
        // this._buildTextures();

    }
    dirtyUniforms(){
        this._dirtyUniforms = true;
    }
    cleanUniforms(){
        this._dirtyUniforms = false;
    }
    isDirtyUniforms(){
        return this._dirtyUniforms;
    }
    get uniformLength(){
        return this.getUniformBuffer().length
    }
    getUniformBuffer(){
        return [];
    }
    get isDeferred(){
        return this._isDeferred;
    }

    setTexture(name, texture){
        if(!this._textures[name]){
            throw new Error(`Texture ${name} not found in material.`);
        }
        this._textures[name].texture = texture;
        if(texture.sampler) { this._textures[name].sampler = texture.sampler; }
        
        // this._buildBindGroup();
    }
    setUniform(name, data){
        if(!this._uniforms[name]){
            throw new Error(`Uniform ${name} not found in material.`);
        }
        this._uniforms[name].data = data;
        this._engine.device && this._uniforms[name].writeBuffer(this._engine.device);
    }

    getUniform(name){
        return this._uniforms[name];
    }

    getTexture(name){
        return this._textures[name] ? this._textures[name].texture : null;
    }

    update(){
        this._build();
    }

    setup(){ // Override this method in subclasses to set up uniforms and textures
        this._build();
    }

    _build(){
        this._buildBindGroup();
    }

    // _buildUniforms(){
    //     const requiredUniforms = this._shader.uniformRequirements;
    //     for (const uniformName in requiredUniforms) {
    //         const uniform = requiredUniforms[uniformName];
    //         // console.log(uniform);
    //         this.addUniform(uniformName, uniform.binding, uniform.length, new uniform.Type(uniform.length) );
    //     }
    // }

    // _buildTextures(){
    //     const requiredTextures = this._shader.textureRequirements;
    //     for (const textureName in requiredTextures) {
    //         const texture = requiredTextures[textureName];
    //         this.addTexture(textureName, texture.binding, null, texture.noSampler);
    //     }
    // }

    _buildBindGroup(){
        // let ents = this._getBindGroupEntries();
        // for(let n in ents){
        //     console.log(ents[n]);
        // }
        // console.log(this._shader.localBindGroupLayout);
        if(this._shader.localBindGroupLayout){
            this._bindGroup = this._engine.device.createBindGroup({
                label: `${this._name} Bind Group`,
                layout: this._shader.localBindGroupLayout,
                entries: this._getBindGroupEntries()
            });
        }else{
            console.warn(`${this._name}:Shader ${this._shader.name} does not have a local bind group layout. Bind group not created.`);
        }
    }


    addUniform(name, binding, length, data){
        let uniform;
        if(data && (data instanceof Uniform) ){
            uniform = data;
        }else{
            uniform = new Uniform(name, binding, this._engine.device, data, length);
        }
        this._uniforms[name] = uniform;
        if(data){
            uniform.writeBuffer(this._engine.device);
        }
        return uniform;
    }

    addTexture(name, binding, texture, sampler=null, viewKey=null){
        this._textures[name] = new TextureBinding(name, binding, texture, sampler || texture.sampler, viewKey);
        return this._textures[name];
    }

    _getBindGroupEntries(){
        const _uniforms = this._uniforms;
        const _textures = this._textures;
        // console.log("name", this._name);
        // console.log("uniforms", _uniforms);
        // console.log("textures", _textures);
        const entries = [];
        for (const uniformName in _uniforms) {
            const uniform = _uniforms[uniformName];
            entries.push({
                binding: uniform.binding,
                resource: { buffer: uniform.buffer }
            });
        }
        for (const textureName in _textures) {
            const textureInfo = _textures[textureName];
            entries.push({
                binding: textureInfo.binding,
                resource: textureInfo.view
            });
            if(textureInfo.hasSampler()){
                entries.push({
                    binding: textureInfo.binding + 1,
                    resource: textureInfo.sampler
                });
            }
        }
        // console.log("bind group entries", entries);
        return entries;
    }

    updateUniforms(){
        for (const uniformName in this._uniforms) {
            const uniform = this._uniforms[uniformName];
            uniform.writeBuffer(this._engine.device);
        }
    }

    get shader(){
        return this._shader;
    }

    get bindGroup(){
        return this._bindGroup;
    }

    get pipeline(){
        return this._shader.pipeline;
    }
}

class Uniform {
    constructor(name, device, data){
        this.name = name;
        // this.binding = binding;
        this.size = data.byteLength;
        this.data = data;

        this.buffer = device.createBuffer({
            label: `Uniform Buffer: ${name}`,
            size: Math.max(128, this.size),
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
    }

    writeBuffer(device){
        device.queue.writeBuffer(this.buffer, 0, this.data);
    }
}

class TextureBinding {
    constructor(name, binding, texture, sampler=null, viewKey=null){
        this.name = name;
        this.binding = binding;
        this._texture = texture;
        this.sampler = sampler;
        this.viewKey = viewKey || 'view';
    }

    hasSampler(){
        return this.sampler !== null;
    }

    set texture(value){
        if(value && !(value instanceof TextureBase)){
            throw new Error(`Texture must be an WebEngine Texture.`);
        }
        this._texture = value;
    }

    get texture(){
        return this._texture;
    }

    get view(){
        if(!this._texture){
            return null;
        }
        return this._texture[this.viewKey];
    }
}