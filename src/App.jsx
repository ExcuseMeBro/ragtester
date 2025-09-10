import { useState, useRef, useEffect } from 'react'
import './App.css'

function App() {
  const [messages, setMessages] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const sendMessage = async () => {
    if (!inputValue.trim() || isLoading) return

    const userMessage = { type: 'user', content: inputValue }
    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)

    try {
      const response = await fetch('https://bonne.junkgpt.com/ask-question/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
           question: [{
             message_type: "user",
             content: inputValue
           }]
         })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let botMessage = { type: 'bot', content: '' }
        let sources = ''
        
        setMessages(prev => [...prev, botMessage])

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          
          // Parse streaming data
          const lines = chunk.split('\n')
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const jsonStr = line.substring(6) // Remove 'data: ' prefix
                const data = JSON.parse(jsonStr)
                
                // Process content updates
                if (data.type === 'update' && data.content !== undefined) {
                  botMessage.content += data.content
                }
                // Collect sources
                 else if (data.type === 'sources' && data.content !== undefined) {
                   // Remove "Sources:" prefix and process the content
                   let sourceContent = data.content
                   if (sourceContent.startsWith('Sources: ')) {
                     sourceContent = sourceContent.substring(9) // Remove "Sources: "
                   }
                   
                   // Split by comma and create list items
                   const sourceItems = sourceContent.split(',').map(item => item.trim()).filter(item => item.length > 0)
                   if (sourceItems.length > 0) {
                     sources = `<ul>${sourceItems.map(item => `<li>${item}</li>`).join('')}</ul>`
                   }
                 }
              } catch (e) {
                // If not valid JSON, treat as regular content
                botMessage.content += chunk
              }
            }
          }
          
          // Update message with content and sources at the end
          const finalContent = botMessage.content + (sources ? `\n\n<div class="sources"><strong>Sources:</strong> ${sources}</div>` : '')
          
          setMessages(prev => {
            const newMessages = [...prev]
            newMessages[newMessages.length - 1] = { ...botMessage, content: finalContent }
            return newMessages
          })
        }
    } catch (error) {
       console.error('Error:', error)
       setMessages(prev => [...prev, { 
         type: 'bot', 
         content: 'Sorry, an error occurred. Please try again.' 
       }])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="chatbot-container">
      <div className="chatbot-header">
        <h1>AI Chatbot</h1>
      </div>
      
      <div className="messages-container">
        {messages.map((message, index) => (
           <div key={index} className={`message ${message.type}`}>
             <div className="message-content">
               {message.type === 'bot' ? (
                 <div dangerouslySetInnerHTML={{ __html: message.content }} />
               ) : (
                 message.content
               )}
             </div>
           </div>
         ))}
        {isLoading && (
          <div className="message bot">
            <div className="message-content loading">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <div className="input-container">
        <textarea
           value={inputValue}
           onChange={(e) => setInputValue(e.target.value)}
           onKeyPress={handleKeyPress}
           placeholder="Type your message..."
           disabled={isLoading}
           rows={1}
         />
        <button 
           onClick={sendMessage} 
           disabled={!inputValue.trim() || isLoading}
           className="send-button"
         >
           {isLoading ? '...' : 'Send'}
         </button>
      </div>
    </div>
  )
}

export default App
