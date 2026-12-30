class HBAOPBlurEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultHBAOPBlurEffectShader']);

        this.renderDescriptor = {
            label: 'HBAOPBlurEffectRenderDescriptor',
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthReadOnly: true,
            //     stencilReadOnly: true,
            // },
        };

        this.inputTexture;
        this.depthTexture;
        this.pingTexture;
        this.pongTexture;
        this.outputTexture;

        this.blurCount = 3;

        this.inputParams = new Float32Array(10);
        this.inputParamsUniform;
        this.pingPongParams = new Float32Array(10);
        this.pingPongParamsUniform;

        this._bindInputGroupResources = this._bindGroupResources
        this._bindPingPongGroupResources = new BindGroupResources();
        this._bindPongPingGroupResources = new BindGroupResources();

        this._bindPingPongGroup = null;
        this._bindPongPingGroup = null;
    }

    /**
     * 
     * @param {TextureBase} inputTexture 
     * @param {TextureBase} pingTexture 
     * @param {TextureBase} outputTexture 
     */
    setup(inputTexture, depthTexture, pingTexture, outputTexture){
        const device = this._engine.device;

        this.inputTexture = inputTexture;
        this.depthTexture = depthTexture;
        this.pingTexture = pingTexture;
        this.pongTexture = outputTexture;
        this.outputTexture = outputTexture;

        this.inputParamsUniform = new Uniform('HBAO-Blur-Input', device, this.inputParams);
        this.pingPongParamsUniform = new Uniform('HBAO-Blur-PingPong', device, this.pingPongParams);
        // this.updateParams();
        const linearSampler = device.createSampler({
            addressModeU: "clamp-to-edge",
            addressModeV: "clamp-to-edge",
            magFilter: 'linear',
            minFilter: 'linear',
            mipmapFilter: 'linear',
        });
        const depthSampler = linearSampler;
        // device.createSampler({
        //     addressModeU: "clamp-to-edge",
        //     addressModeV: "clamp-to-edge",
        //     magFilter: "nearest",
        //     minFilter: "nearest",
        // });

        this._bindPingPongGroupResources.addTextureView(0);
        this._bindPongPingGroupResources.addTextureView(0);
        this._bindInputGroupResources.addTextureView(0);


        this._bindPingPongGroupResources.addTextureSampler(1, linearSampler);
        this._bindPongPingGroupResources.addTextureSampler(1, linearSampler);
        this._bindInputGroupResources.addTextureSampler(1, linearSampler);


        this._bindPingPongGroupResources.addTextureView(2);
        this._bindPongPingGroupResources.addTextureView(2);
        this._bindInputGroupResources.addTextureView(2);


        this._bindPingPongGroupResources.addTextureSampler(3, depthSampler);
        this._bindPongPingGroupResources.addTextureSampler(3, depthSampler);
        this._bindInputGroupResources.addTextureSampler(3, depthSampler);

        this._bindPingPongGroupResources.addUniform(4, this.pingPongParamsUniform.buffer);
        this._bindPongPingGroupResources.addUniform(4, this.pingPongParamsUniform.buffer);
        this._bindInputGroupResources.addUniform(4, this.inputParamsUniform.buffer);
        // this.addTextureViewBinding(0);
        // this.addTextureSamplerBinding(1, linearSampler);
        // this.addTextureViewBinding(2);
        // this.addTextureSamplerBinding(3, linearSampler);
        // this.addUniformBinding(4, this.paramsUniform.buffer);

        this._build();
    }

    _build(){

        // this.setTextureView(0, this.inputTexture.view);
        // this.setTextureView(2, this.depthTexture.depthView);

        // this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this._bindInputGroupResources.setTextureView(0, this.inputTexture.view);
        this._bindInputGroupResources.setTextureView(2, this.depthTexture.view);

        this._bindPingPongGroupResources.setTextureView(0, this.pingTexture.view);
        this._bindPingPongGroupResources.setTextureView(2,  this.depthTexture.view);

        this._bindPongPingGroupResources.setTextureView(0, this.pongTexture.view);
        this._bindPongPingGroupResources.setTextureView(2, this.depthTexture.view);
        this.updateUniforms();

        this._buildBindGroup();
    }

    _buildBindGroup(){
        // console.log(this._bindGroupResources.getEntries());
        console.log(this._bindInputGroupResources.getEntries())
        console.log(this._bindPingPongGroupResources.getEntries())
        console.log(this._bindPongPingGroupResources.getEntries())

        this._bindInputGroup = this._engine.device.createBindGroup({
            label: `${this._name} Bind Input Group`,
            layout: this._shader.localBindGroupLayout,
            entries: this._bindInputGroupResources.getEntries()
        });
        this._bindPingPongGroup = this._engine.device.createBindGroup({
            label: `${this._name} Bind PingPong Group`,
            layout: this._shader.localBindGroupLayout,
            entries: this._bindPingPongGroupResources.getEntries()
        });
        this._bindPongPingGroup = this._engine.device.createBindGroup({
            label: `${this._name} Bind PongPing Group`,
            layout: this._shader.localBindGroupLayout,
            entries: this._bindPongPingGroupResources.getEntries()
        });
    }

    updateUniforms(){
        const ratio = this.inputTexture.width/this.outputTexture.width;
        let tapOffset = (ratio-1)/2;

        this.inputParams[0] = tapOffset;
        this.inputParams[1] = tapOffset;

        this.inputParams[2] = this.inputTexture.width;
        this.inputParams[3] = this.inputTexture.height;

        this.inputParams[4] = this.pingTexture.width;
        this.inputParams[5] = this.pingTexture.width;

        // -----

        this.pingPongParams[0] = 0;
        this.pingPongParams[1] = 0;

        this.pingPongParams[2] = this.pingTexture.width;
        this.pingPongParams[3] = this.pingTexture.height;

        this.pingPongParams[4] = this.pingTexture.width;
        this.pingPongParams[5] = this.pingTexture.width;

        this.inputParamsUniform.writeBuffer(this._engine.device);
        this.pingPongParamsUniform.writeBuffer(this._engine.device);
    }

    render(commandEncoder, engine, vertexIndex=0, alterPass=null){
        this.onRender(engine);
        // if(this.name.includes("output") && !this.asbs){ console.log("descriptor", this.renderDescriptor); this.asbs = 1; }

        let mode = 'input-ping'

        // this.setVertical();
        // this.renderDescriptor.colorAttachments[0].view = this.pingTexture.view;
        // const passEncoder = commandEncoder.beginRenderPass(this.renderDescriptor);
        // passEncoder.setPipeline(this._shader.pipeline);
        // passEncoder.setBindGroup(0, this._bindInputGroup);
        // passEncoder.draw(3, 1);
        // passEncoder.end();
        let vertical = true;
        
        for(let i = 0; i < this.blurCount*2; i++){ //this.blurCount*2
            if(mode == 'input-ping' || mode == 'pong-ping'){
                // console.log("TO ping")
                this.renderDescriptor.colorAttachments[0].view = this.pingTexture.view;
                // this.setVertical();
                vertical = true;
            }else{
                // console.log("TO pong")
                this.renderDescriptor.colorAttachments[0].view = this.pongTexture.view;
                // this.setHorizontal();
                vertical = false;
            }
            // this.renderDescriptor.colorAttachments[0].view = this.pongTexture.view;

            // if(i%2==0){
            //     this.setVertical(); // input-ping, pong-ping
            // }else{
            //     this.setHorizontal(); // ping-pong
            // }
            // this.setVertical();
            // this.setHorizontal();

            const passEncoder = commandEncoder.beginRenderPass(this.renderDescriptor);

            passEncoder.setPipeline(this._shader.pipeline);
            if(mode == 'input-ping'){
                // console.log("FROM input")
                passEncoder.setBindGroup(0, this._bindInputGroup);
            }else if(mode == 'ping-pong'){
                // console.log("FROM ping")
                passEncoder.setBindGroup(0, this._bindPingPongGroup);
            }else{
                // console.log("FROM pong")
                passEncoder.setBindGroup(0, this._bindPongPingGroup);
            }

            // passEncoder.draw(3, 1, 0, vertical ? 1 : 0);
            passEncoder.draw(3, 1, 0, this.blurCount*2-i-1);
            passEncoder.end();
            if(mode == 'input-ping'){
                mode = 'ping-pong'
            }else if(mode == 'ping-pong'){
                mode = 'pong-ping'
            }else if(mode == 'pong-ping'){
                mode = 'ping-pong'
            }
        }
    }
    // computeWithPass(passEncoder, engine, vertexIndex=0, alterPass=null, callOnRender=true){
    //     if(callOnRender){
    //         this.onRender(engine);
    //     }

    //     passEncoder.setPipeline(this._shader.pipeline);

    //     this.setBindGroups(passEncoder); 

    //     if(alterPass){
    //         alterPass(passEncoder);
    //     }
    //     passEncoder.draw(3, 1);
    // }


    setBindGroups(passEncoder){
        // passEncoder.setBindGroup(0, this._bindGroup);
    }

    
    // onRender(engine){
    //     super.onRender(engine);
    // }

    // onResize(engine){
    //     this._build();
    // }
}